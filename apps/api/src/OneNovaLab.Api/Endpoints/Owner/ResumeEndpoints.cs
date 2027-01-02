using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.Features;
using OneNovaLab.Api.Endpoints.Stock;
using OneNovaLab.Infrastructure.Security;
using OneNovaLab.Infrastructure.Owner;

namespace OneNovaLab.Api.Endpoints.Owner;

public static class ResumeEndpoints
{
    private const string Scheme = "resume-viewer";
    private const string Prefix = "/v1/resume";
    private const string Upload = "/v1/admin/uploads/resume";
    private const int MaxImage = 10 * 1024 * 1024;
    public sealed record Login(string Pin);
    public sealed record Release(Guid? Expected, string Pin, JsonElement Profile, string[] Images);

    public static void AddResume(this IServiceCollection services, IWebHostEnvironment env)
    {
        services.AddSingleton<IResumeBlobs, ResumeBlobs>();
        services.AddSingleton<ResumeStorage>();
        services.AddAuthentication().AddCookie(Scheme, o =>
        {
            o.Cookie.Name = "onenova.resume";
            o.Cookie.Path = "/api" + Prefix;
            o.Cookie.HttpOnly = true;
            o.Cookie.SameSite = SameSiteMode.Strict;
            o.Cookie.SecurePolicy = env.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            o.ExpireTimeSpan = TimeSpan.FromHours(2);
            o.SlidingExpiration = false;
        });
    }

    public static async Task Headers(HttpContext h, RequestDelegate next)
    {
        var upload = h.Request.Path.StartsWithSegments(Upload);
        if (upload || h.Request.Path.StartsWithSegments(Prefix))
        {
            h.Response.Headers.CacheControl = "private, no-store";
            h.Response.Headers["X-Content-Type-Options"] = "nosniff";
            h.Response.Headers["X-Robots-Tag"] = "noindex, noarchive";
            h.Response.Headers["Cross-Origin-Resource-Policy"] = "same-origin";
            if (!HttpMethods.IsGet(h.Request.Method) && h.Request.Headers[upload ? "X-OneNova-Owner" : "X-Resume-Request"] != "1")
            { h.Response.StatusCode = 403; return; }
            if (h.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } limit)
                limit.MaxRequestBodySize = upload ? MaxImage : 1024;
        }
        await next(h);
    }

    private static bool ValidPin(string? pin) => pin is { Length: 6 } && pin.All(char.IsAsciiDigit);
    private static async Task<(ResumeStorage.Publication? Item, bool Owner)> Access(HttpContext h, ResumeStorage store, CancellationToken ct)
    {
        var owner = (await h.AuthenticateAsync(OwnerEndpoints.Scheme)).Succeeded;
        var ticket = owner ? null : (await h.AuthenticateAsync(Scheme)).Principal?.FindFirstValue("edition");
        if (!owner && ticket is null) return (null, false);
        var item = await store.Read(ct);
        return (owner || ticket == item?.Version.ToString("N") ? item : null, owner);
    }

    public static void MapResume(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(Prefix);
        group.MapGet("/profile", async (HttpContext h, ResumeStorage store, CancellationToken ct) =>
        {
            var (item, owner) = await Access(h, store, ct);
            if (item is null) return owner ? Results.NotFound() : Results.Unauthorized();
            return Results.Ok(new { owner, profile = item.Profile });
        });
        group.MapGet("/media/{id}", async (HttpContext h, ResumeStorage store, string id, CancellationToken ct) =>
        {
            var (item, _) = await Access(h, store, ct);
            if (item is null || !item.Images.Contains(id, StringComparer.Ordinal)) return Results.NotFound();
            await store.MediaGate.WaitAsync(ct);
            try
            {
                var image = await store.Image(item.Version, id, ct);
                return Results.Bytes(image, id.StartsWith("full-", StringComparison.Ordinal) ? "image/jpeg" : "image/webp");
            }
            finally { store.MediaGate.Release(); }
        });
        group.MapPost("/login", SignIn).RequireRateLimiting("resume-login");
        group.MapPost("/logout", async (HttpContext h) =>
        {
            await h.SignOutAsync(Scheme);
            return Results.NoContent();
        });
        var admin = app.MapGroup(Upload).RequireAuthorization(OwnerEndpoints.Policy);
        admin.MapPut("/{version:guid}/media/{id}", UploadImage);
        admin.MapPost("/{version:guid}/publish", Publish);
    }

    private static async Task<IResult> SignIn(Login input, HttpContext h, ResumeStorage store, Pbkdf2PasswordHasher hasher, CancellationToken ct)
    {
        if (!ValidPin(input.Pin)) return Results.BadRequest();
        if (!await store.LoginGate.WaitAsync(0, ct)) return Results.StatusCode(429);
        try
        {
            if (store.Attempts.IsLocked()) return Results.StatusCode(429);
            var item = await store.Read(ct);
            if (item is null) return Results.StatusCode(503);
            if (!hasher.Verify(input.Pin, item.Hash, out _))
            {
                store.Attempts.RecordFailure();
                return Results.Unauthorized();
            }
            store.Attempts.RecordSuccess();
            var identity = new ClaimsIdentity([new Claim("edition", item.Version.ToString("N"))], Scheme);
            await h.SignInAsync(Scheme, new ClaimsPrincipal(identity));
            return Results.NoContent();
        }
        finally { store.LoginGate.Release(); }
    }

    private static async Task<IResult> UploadImage(HttpContext h, Guid version, string id, ResumeStorage store, CancellationToken ct)
    {
        if (version == Guid.Empty || !ResumeStorage.ImageId().IsMatch(id) ||
            h.Request.ContentLength is null or <= 0 or > MaxImage) return Results.BadRequest();
        await store.WriteGate.WaitAsync(ct);
        try
        {
            var data = new byte[(int)h.Request.ContentLength.Value];
            await h.Request.Body.ReadExactlyAsync(data, ct);
            if (!ResumeStorage.IsImage(id, data)) return Results.BadRequest();
            if (!await store.AddImage(version, id, data, ct)) return Results.Conflict();
            return Results.Ok(new { sha256 = Convert.ToHexString(SHA256.HashData(data)) });
        }
        finally { store.WriteGate.Release(); }
    }

    private static async Task<IResult> Publish(Guid version, Release input, ResumeStorage store, IConfiguration config,
        Pbkdf2PasswordHasher hasher, CancellationToken ct)
    {
        if (version == Guid.Empty || !ValidPin(input.Pin) || input.Profile.ValueKind != JsonValueKind.Object ||
            input.Profile.GetRawText().Length > 128000 || input.Images is not { Length: >= 1 and <= 600 } ||
            input.Images.Any(id => id is null || !ResumeStorage.ImageId().IsMatch(id)) ||
            hasher.Verify(input.Pin, config["STOCK_OWNER_PASSWORD_HASH"]!, out _)) return Results.BadRequest();
        await store.WriteGate.WaitAsync(ct);
        try
        {
            var next = new ResumeStorage.Publication(version, hasher.Hash(input.Pin), input.Profile, input.Images);
            return await store.Publish(next, input.Expected, ct) ? Results.NoContent() : Results.Conflict();
        }
        finally { store.WriteGate.Release(); }
    }
}
