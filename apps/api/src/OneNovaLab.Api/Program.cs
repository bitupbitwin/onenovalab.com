using System.Threading.RateLimiting;
using OneNovaLab.Api.Configuration;
using OneNovaLab.Api.Endpoints.Ai;
using OneNovaLab.Api.Endpoints.Downloads;
using OneNovaLab.Api.Endpoints.Health;
using OneNovaLab.Api.Endpoints.Owner;
using OneNovaLab.Api.Endpoints.Stock;
using OneNovaLab.Api.Middleware;
using OneNovaLab.Infrastructure;
using Scalar.AspNetCore;
using Serilog;
using Serilog.Events;

var builder = WebApplication.CreateBuilder(args);

// ─── 配置 ────────────────────────────────────────────────────────────
// 运维用干净的 UPPER_SNAKE_CASE 环境变量（命名词典 §6），
// 在这里映射为强类型 Options，业务代码不直接读环境变量。
var apiOptions = ApiOptions.FromConfiguration(builder.Configuration);
var authOptions = AuthOptions.FromConfiguration(builder.Configuration);
builder.Services.AddSingleton(apiOptions);
builder.Services.AddSingleton(authOptions);

// ─── 日志 ────────────────────────────────────────────────────────────
// stdout 供 docker logs 与后续日志采集；滚动文件供服务器本地留存。
builder.Host.UseSerilog((context, services, configuration) => configuration
    .ReadFrom.Configuration(context.Configuration)
    .ReadFrom.Services(services)
    .Enrich.FromLogContext()
    .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
    .WriteTo.Console()
    .WriteTo.File(
        Path.Combine(context.Configuration["LOG_FILE_ROOT"] ?? "logs", "api-.log"),
        rollingInterval: RollingInterval.Day,
        retainedFileCountLimit: 14,
        shared: true));

// ─── 服务 ────────────────────────────────────────────────────────────
// 反向代理头。生产链路 浏览器─HTTPS─►Nginx─HTTP─►api，
// 不配置会导致限流按 Nginx IP 计数、审计日志 IP 全部错误（ADR-0009）。
builder.Services.AddForwardedHeaders(builder.Configuration);

builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<OneNovaLab.Infrastructure.Persistence.AiQuotaStore>();
builder.Services.AddStock(builder.Environment);
// 站长登录与学习进度同步（ADR-0019），必须在 AddStock 之后：默认认证方案仍是股票工作台
builder.Services.AddOwner(builder.Environment);
builder.Services.AddResume(builder.Environment);

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ProblemDetailsExceptionHandler>();

builder.Services.AddHealthChecks()
    .AddNpgSql(
        connectionString: DependencyInjection.ResolveConnectionString(builder.Configuration),
        name: "postgres",
        tags: ["ready"]);

builder.Services.AddOpenApi("v1");

// 下载限流：每个 IP 每 10 分钟 20 次。签名 URL 的流量按量计费，
// 挡住脚本反复下载大文件刷流量。依赖 UseForwardedHeaders 拿到真实 IP（ADR-0009）。
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("resume-login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions { PermitLimit=5, Window=TimeSpan.FromMinutes(10), QueueLimit=0 }));
    options.AddPolicy(StockEndpoints.LoginLimit, context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions { PermitLimit=5, Window=TimeSpan.FromMinutes(10), QueueLimit=0 }));
    options.AddPolicy(StockEndpoints.RequestLimit, context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? "anonymous", _ => new FixedWindowRateLimiterOptions { PermitLimit=120, Window=TimeSpan.FromMinutes(1), QueueLimit=0 }));
    // 站长接口：认证在限流之后才发生，这里按 IP 分区；进度同步每次停顿才传一次，60 次/分钟足够
    options.AddPolicy(OwnerEndpoints.RequestLimit, context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ => new FixedWindowRateLimiterOptions { PermitLimit=60, Window=TimeSpan.FromMinutes(1), QueueLimit=0 }));
    options.AddPolicy(DownloadEndpoints.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0,
            }));
});

var app = builder.Build();

// 配置了独立密钥卷的部署在接收请求前验证读写，避免首次保存时才发现卷不可用。
if (!string.IsNullOrWhiteSpace(app.Configuration["FAMILY_KEY_ROOT"]))
    app.Services.GetRequiredService<FamilyDocuments>().CheckKeyRing();

// ─── 管道 ────────────────────────────────────────────────────────────
// 必须是第一个中间件：后续所有中间件（PathBase 守卫、限流、日志）
// 都依赖已修正的 Scheme / Host / RemoteIpAddress。
app.UseForwardedHeaders();

// PathBase 让容器内外路径完全一致（ADR-0006）：
// 容器内 curl http://localhost:8080/api/health 与浏览器访问 /api/health 是同一路径。
if (!string.IsNullOrEmpty(apiOptions.PathBase))
{
    // 守卫必须在 UsePathBase 之前：此时 Request.Path 仍带完整前缀
    app.UsePathBaseGuard(apiOptions.PathBase);
    app.UsePathBase(apiOptions.PathBase);
}

app.UseExceptionHandler();
app.UseSerilogRequestLogging();
app.Use(StockEndpoints.StockHeaders);
app.Use(OwnerEndpoints.OwnerHeaders);
app.Use(ResumeEndpoints.Headers);
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapHealthEndpoints();
app.MapDownloadEndpoints();
app.MapStockEndpoints();
app.MapOwnerEndpoints();
app.MapResume();
app.MapAiQuotaEndpoints();

// API 文档仅在非生产环境暴露
if (!app.Environment.IsProduction())
{
    app.MapOpenApi("/openapi/{documentName}.json");
    app.MapScalarApiReference("/docs", options => options
        .WithTitle("OneNova Lab Platform API"));
}

app.Run();

/// <summary>供集成测试通过 WebApplicationFactory 引用。</summary>
public partial class Program;
