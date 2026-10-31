using System.Globalization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.DataProtection;
using OneNovaLab.Application.Abstractions;
using OneNovaLab.Infrastructure.Security;
using OneNovaLab.Infrastructure.Stock;

namespace OneNovaLab.Api.Endpoints.Stock;
public static class StockEndpoints
{
    public const string Scheme = "stock-owner";
    public const string LoginLimit = "stock-login";
    public const string RequestLimit = "stock-requests";
    private static readonly SemaphoreSlim LoginGate = new(1, 1);
    private const string Prefix = "/v1/stock";
    public const int MinPasswordLength = 6;
    public static string Stamp(IConfiguration c) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(c["STOCK_OWNER_PASSWORD_HASH"] ?? "")));
    public static bool Configured(IConfiguration c) => (c["STOCK_OWNER_PASSWORD_HASH"] ?? "").StartsWith("$pbkdf2-sha256$i=600000$", StringComparison.Ordinal);
    public static void AddStock(this IServiceCollection services, IWebHostEnvironment env)
    {
        services.AddScoped<StockJobStore>();
        services.AddSingleton(_ => new StockLoginGuard());
        // One API instance with a read-only root filesystem: restart requires signing in again.
        services.AddDataProtection().UseEphemeralDataProtectionProvider();
        services.AddAuthentication(Scheme).AddCookie(Scheme, o =>
        {
            o.Cookie.Name = "onenova.stock"; o.Cookie.HttpOnly = true;
            o.Cookie.SameSite = SameSiteMode.Strict; o.Cookie.Path = "/api/v1/stock";
            o.Cookie.SecurePolicy = env.IsProduction() ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            o.ExpireTimeSpan = TimeSpan.FromHours(8); o.SlidingExpiration = false;
            o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
            o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
            o.Events.OnValidatePrincipal = c =>
            {
                var cfg = c.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
                if (!Configured(cfg) || c.Principal?.FindFirstValue("stock-stamp") != Stamp(cfg)) c.RejectPrincipal();
                return Task.CompletedTask;
            };
        });
        services.AddAuthorization(o => o.AddPolicy("stock-owner", p => p.AddAuthenticationSchemes(Scheme).RequireClaim(ClaimTypes.NameIdentifier, "owner")));
    }
    public static async Task StockHeaders(HttpContext ctx, RequestDelegate next)
    {
        if (ctx.Request.Path.StartsWithSegments(Prefix))
        {
            ctx.Response.Headers.CacheControl = "no-store";
            ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
            var max = ctx.Features.Get<IHttpMaxRequestBodySizeFeature>();
            if (max is { IsReadOnly: false }) max.MaxRequestBodySize = ctx.Request.Path.Value!.EndsWith("/complete", StringComparison.Ordinal) ? 768 * 1024 : 4096;
            if (ctx.Request.Method != "GET" && !ctx.Request.Path.StartsWithSegments(Prefix + "/worker") && ctx.Request.Headers["X-Stock-Request"] != "1")
            { ctx.Response.StatusCode = 403; return; }
        }
        await next(ctx);
    }
    private static IResult Error(string error, int status = 409) => Results.Json(new { error }, statusCode: status);
    public static IEndpointRouteBuilder MapStockEndpoints(this IEndpointRouteBuilder app)
    {
        var root = app.MapGroup(Prefix);
        root.MapGet("/session", (HttpContext h, IConfiguration c) => Results.Ok(new { configured=Configured(c), authenticated=h.User.Identity?.IsAuthenticated == true }));
        root.MapPost("/login", async (LoginRequest input, HttpContext h, IConfiguration c, Pbkdf2PasswordHasher hasher, StockLoginGuard guard) =>
        {
            if (!Configured(c)) return Error("owner_unconfigured", 503);
            if (guard.IsLocked()) return Error("login_locked", 429);
            bool valid = false;
            if (input.Password is { Length: >= MinPasswordLength and <= 256 })
            {
                if (!await LoginGate.WaitAsync(0)) return Error("login_busy",429);
                try { valid = hasher.Verify(input.Password, c["STOCK_OWNER_PASSWORD_HASH"]!, out _); }
                catch (Exception e) when (e is FormatException or ArgumentException) { return Error("owner_unconfigured", 503); }
                finally { LoginGate.Release(); }
            }
            if (!valid) { guard.RecordFailure(); return Error("invalid_password", 401); }
            guard.RecordSuccess();
            var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,"owner"), new Claim("stock-stamp",Stamp(c))], Scheme);
            await h.SignInAsync(Scheme,new ClaimsPrincipal(identity)); return Results.Ok(new { authenticated=true });
        }).RequireRateLimiting(LoginLimit);
        var owner = root.MapGroup("").RequireAuthorization("stock-owner").RequireRateLimiting(RequestLimit);
        owner.MapPost("/logout", async (HttpContext h) => { await h.SignOutAsync(Scheme); return Results.NoContent(); });
        owner.MapGet("/jobs", async (StockJobStore store, IClock clock, CancellationToken ct) =>
        {
            var (worker,jobs) = await store.List("owner", ct);
            return Results.Ok(new {
                workerOnline = worker is not null && worker.LastSeen > clock.UtcNow.AddSeconds(-90),
                methods = worker?.Methods.Split(',',StringSplitOptions.RemoveEmptyEntries) ?? [],
                capacityAvailable = worker?.CapacityAvailable ?? false,
                jobs = jobs.Select(Summary)
            });
        });
        owner.MapPost("/jobs", async (CreateRequest input, StockJobStore store, IClock clock, CancellationToken ct) =>
        {
            if (input.RequestId == Guid.Empty || !StockJobStore.Methods.Contains(input.Method) || input.Ticker is null ||
                !Regex.IsMatch(input.Ticker, "^[0-9]{6}$") || !DateOnly.TryParseExact(input.Date,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var date) ||
                date < new DateOnly(2000,1,1) || date > DateOnly.FromDateTime(clock.UtcNow.UtcDateTime.AddHours(8))) return Error("invalid_input",400);
            if (input.Method == "trading-agents" && !input.ConfirmPaid) return Error("paid_confirmation_required",400);
            var (job,error) = await store.Create("owner",input.RequestId,input.Method,input.Ticker,date,ct);
            return error is null ? Results.Ok(Summary(job!)) : Error(error);
        });
        owner.MapGet("/jobs/{id:guid}/report", async (Guid id, StockJobStore store, CancellationToken ct) =>
        {
            var job = await store.Report("owner",id,ct);
            return job is null ? Results.NotFound() : Results.Ok(new { report=job.Report, ticker=job.Ticker, method=job.Method, requestedDate=job.RequestedDate });
        });
        owner.MapPost("/jobs/{id:guid}/cancel", async (Guid id, StockJobStore store, CancellationToken ct) =>
            await store.Cancel("owner",id,ct) ? Results.NoContent() : Error("cannot_cancel"));
        var worker = root.MapGroup("/worker").AddEndpointFilter(async (context,next) =>
        {
            var cfg = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
            var expected = cfg["STOCK_WORKER_TOKEN"] ?? "";
            var actual = context.HttpContext.Request.Headers.Authorization.ToString();
            if (expected.Length < 32 || actual.Length > 512 || !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes("Bearer " + expected),Encoding.UTF8.GetBytes(actual)))
                return Error("unauthorized_worker",401);
            return await next(context);
        });
        worker.MapPost("/claim", async (ClaimRequest input, StockJobStore store, CancellationToken ct) =>
        {
            if (input.Methods is null || input.Methods.Length > 3 || input.Methods.Any(m => !StockJobStore.Methods.Contains(m))) return Error("invalid_input",400);
            var job = await store.Claim(input.Methods.Distinct().ToArray(),input.CapacityAvailable,ct);
            return job is null ? Results.NoContent() : Results.Ok(new { job.Id, job.Method, job.Ticker, date=job.RequestedDate, job.LeaseToken });
        });
        worker.MapPost("/{id:guid}/heartbeat", async (Guid id, LeaseRequest input, StockJobStore store, CancellationToken ct) =>
            await store.Heartbeat(id,input.LeaseToken,ct) ? Results.NoContent() : Error("lease_lost"));
        worker.MapPost("/{id:guid}/complete", async (Guid id, CompleteRequest input, StockJobStore store, CancellationToken ct) =>
        {
            if (input.Report is not null && (string.IsNullOrWhiteSpace(input.Report) || Encoding.UTF8.GetByteCount(input.Report) > StockJobStore.MaxReportBytes)) return Error("invalid_report",400);
            string[] codes = ["engine_failed","timeout","out_of_memory","report_too_large","engine_unconfigured","worker_interrupted"];
            if (input.Report is null && !codes.Contains(input.Error ?? "")) return Error("invalid_error",400);
            return await store.Complete(id,input.LeaseToken,input.Report,input.Error,ct) ? Results.NoContent() : Error("lease_lost");
        });
        return app;
    }
    private static object Summary(OneNovaLab.Domain.Modules.Stock.StockJob j) => new { j.Id,j.Method,j.Ticker,date=j.RequestedDate,j.Status,j.CreatedAt,j.StartedAt,j.FinishedAt,j.ErrorCode };
    public record LoginRequest(string Password);
    public record CreateRequest(Guid RequestId,string Method,string Ticker,string Date,bool ConfirmPaid=false);
    public record ClaimRequest(string[] Methods,bool CapacityAvailable=true);
    public record LeaseRequest(Guid LeaseToken);
    public record CompleteRequest(Guid LeaseToken,string? Report,string? Error);
}
