using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http.Features;
using OneNovaLab.Api.Endpoints.Stock;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Learn;
using OneNovaLab.Infrastructure.Owner;
using OneNovaLab.Infrastructure.Security;
using OneNovaLab.Infrastructure.Stock;

namespace OneNovaLab.Api.Endpoints.Owner;

/// <summary>
/// 站长登录与学习进度同步（ADR-0019）。
///
/// 网站不开放注册：只有一个站长，密码复用股票工作台的 STOCK_OWNER_PASSWORD_HASH，
/// 输错次数与股票工作台共用同一个全站上限（StockLoginGuard）和按 IP 的登录限流，
/// 多一个入口不会让可猜测次数翻倍。站长 Cookie 也用于学习页的服务端身份校验，与股票工作台的 Cookie 互不相通。
/// </summary>
public static class OwnerEndpoints
{
    public const string Scheme = "site-owner";
    public const string Policy = "site-owner";
    public const string RequestLimit = "owner-requests";
    private const string Prefix = "/v1/me";
    private const string StampClaim = "owner-stamp";
    private static readonly SemaphoreSlim LoginGate = new(1, 1);

    public static void AddOwner(this IServiceCollection services, IWebHostEnvironment env)
    {
        services.AddScoped<LearnProgressStore>();
        services.AddScoped<IFamilyStore, FamilyStore>();
        services.AddSingleton<FamilyDocuments>();
        // 默认方案仍是股票工作台；这里只登记一个按名字使用的方案
        services.AddAuthentication().AddCookie(Scheme, o =>
        {
            // 新名字避免原先仅限 /api/v1/me 的 Cookie 与站点级 Cookie 并存时产生歧义。
            o.Cookie.Name = "onenova.owner.session"; o.Cookie.HttpOnly = true;
            o.Cookie.SameSite = SameSiteMode.Strict; o.Cookie.Path = "/";
            o.Cookie.SecurePolicy = env.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            // 只有站长自己的设备会登录，给 30 天、随使用顺延；API 重启或改密码都会让它失效
            o.ExpireTimeSpan = TimeSpan.FromDays(30); o.SlidingExpiration = true;
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
            o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
            o.Events.OnValidatePrincipal = c =>
            {
                var cfg = c.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
                if (!StockEndpoints.Configured(cfg) || c.Principal?.FindFirstValue(StampClaim) != StockEndpoints.Stamp(cfg)) c.RejectPrincipal();
                return Task.CompletedTask;
            };
        });
        services.AddAuthorization(o => o.AddPolicy(Policy, p => p.AddAuthenticationSchemes(Scheme).RequireClaim(ClaimTypes.NameIdentifier, "owner")));
    }

    /// <summary>不缓存；非 GET 必须带 X-OneNova-Owner: 1（SameSite=Strict 之外再加一道 CSRF 门槛）；限制请求体积。</summary>
    public static async Task OwnerHeaders(HttpContext ctx, RequestDelegate next)
    {
        if (ctx.Request.Path.StartsWithSegments(Prefix))
        {
            ctx.Response.Headers.CacheControl = "no-store";
            ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
            var max = ctx.Features.Get<IHttpMaxRequestBodySizeFeature>();
            if (max is { IsReadOnly: false })
                max.MaxRequestBodySize = ctx.Request.Path.StartsWithSegments(Prefix + "/family")
                    ? FamilyStore.MaxBytes * 2
                    : ctx.Request.Path.StartsWithSegments(Prefix + "/progress") ? LearnProgressRules.MaxBytes * 2 : 4096;
            if (ctx.Request.Method != "GET" && ctx.Request.Headers["X-OneNova-Owner"] != "1")
            { ctx.Response.StatusCode = 403; return; }
        }
        await next(ctx);
    }

    private static IResult Error(string error, int status) => Results.Json(new { error }, statusCode: status);

    private static object View(OneNovaLab.Domain.Modules.Learn.LearnProgress row) =>
        new { data = JsonDocument.Parse(row.Data).RootElement, row.Version, row.ModifiedAt };

    public static IEndpointRouteBuilder MapOwnerEndpoints(this IEndpointRouteBuilder app)
    {
        var root = app.MapGroup(Prefix);
        root.MapGet("/session", async (HttpContext h, IConfiguration c) =>
        {
            var result = await h.AuthenticateAsync(Scheme);
            return Results.Ok(new { configured = StockEndpoints.Configured(c), authenticated = result.Succeeded });
        });
        root.MapPost("/login", async (StockEndpoints.LoginRequest input, HttpContext h, IConfiguration c, Pbkdf2PasswordHasher hasher, StockLoginGuard guard) =>
        {
            if (!StockEndpoints.Configured(c)) return Error("owner_unconfigured", 503);
            if (guard.IsLocked()) return Error("login_locked", 429);
            var valid = false;
            if (input.Password is { Length: >= StockEndpoints.MinPasswordLength and <= 256 })
            {
                if (!await LoginGate.WaitAsync(0)) return Error("login_busy", 429);
                try { valid = hasher.Verify(input.Password, c["STOCK_OWNER_PASSWORD_HASH"]!, out _); }
                catch (Exception e) when (e is FormatException or ArgumentException) { return Error("owner_unconfigured", 503); }
                finally { LoginGate.Release(); }
            }
            if (!valid) { guard.RecordFailure(); return Error("invalid_password", 401); }
            guard.RecordSuccess();
            var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "owner"), new Claim(StampClaim, StockEndpoints.Stamp(c))], Scheme);
            await h.SignInAsync(Scheme, new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
            return Results.Ok(new { authenticated = true });
        }).RequireRateLimiting(StockEndpoints.LoginLimit);

        var owner = root.MapGroup("").RequireAuthorization(Policy).RequireRateLimiting(RequestLimit);
        owner.MapPost("/logout", async (HttpContext h) => { await h.SignOutAsync(Scheme); return Results.NoContent(); });
        owner.MapGet("/family", async (IFamilyStore store, FamilyDocuments documents, CancellationToken ct) =>
        {
            try
            {
                var (box, version) = await store.Read(ct);
                var data = await documents.Open(box, ct);
                if (data.TryGetProperty("handbook", out _)) return Results.Ok(new { data, version });
                var handbook = await documents.ReadFile("handbook.json", ct);
                return Results.Ok(new { data, version, handbook });
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or InvalidDataException
                or JsonException or System.Security.Cryptography.CryptographicException)
            {
                return Error("family_unavailable", 503);
            }
        });
        owner.MapPut("/family", async (FamilyRequest input, IFamilyStore store, FamilyDocuments documents, CancellationToken ct) =>
        {
            if (input.Version < 0 || !FamilyDocuments.Valid(input.Data))
                return Error("invalid_family", 400);
            // 旧页面只提交规划和账本，不允许用缺少手册的快照覆盖已有编辑。
            if (input.Version > 0 && !input.Data.TryGetProperty("handbook", out _))
            {
                var (box, version) = await store.Read(ct);
                if (version != input.Version || box is null ||
                    (await documents.Open(box, ct)).TryGetProperty("handbook", out _)) return Error("stale", 409);
            }
            if (!await store.TrySave(documents.Protect(input.Data), input.Version, ct)) return Error("stale", 409);
            return Results.Ok(new { version = input.Version + 1 });
        });
        owner.MapGet("/progress/{module}", async (string module, LearnProgressStore store, CancellationToken ct) =>
        {
            if (!LearnProgressRules.IsValidSlug(module)) return Error("invalid_module", 400);
            var row = await store.Get(module, ct);
            return row is null ? Results.NotFound() : Results.Ok(View(row));
        });
        owner.MapPut("/progress/{module}", async (string module, SaveRequest input, LearnProgressStore store, IClock clock, CancellationToken ct) =>
        {
            if (!LearnProgressRules.IsValidSlug(module)) return Error("invalid_module", 400);
            var data = LearnProgressRules.Normalize(input.Data);
            if (data is null || !LearnProgressRules.IsAcceptableModifiedAt(input.ModifiedAt, clock.UtcNow)) return Error("invalid_input", 400);
            var (row, accepted) = await store.Save(module, data, input.ModifiedAt, ct);
            // 服务器上的更新：拒收，并把那一份带回去，让这台设备直接换成它
            return accepted ? Results.Ok(View(row)) : Results.Json(new { error = "stale", current = View(row) }, statusCode: 409);
        });
        return app;
    }

    public record FamilyRequest(JsonElement Data, int Version);
    public record SaveRequest(JsonElement Data, DateTimeOffset ModifiedAt);
}
