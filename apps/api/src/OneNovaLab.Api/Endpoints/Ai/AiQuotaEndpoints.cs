using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using OneNovaLab.Infrastructure.Persistence;

namespace OneNovaLab.Api.Endpoints.Ai;

public static class AiQuotaEndpoints
{
    private const string Prefix = "/v1/ai/quota";

    public static IEndpointRouteBuilder MapAiQuotaEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(Prefix).AddEndpointFilter(async (context, next) =>
        {
            var configuration = context.HttpContext.RequestServices.GetRequiredService<IConfiguration>();
            var expected = configuration["AI_QUOTA_INTERNAL_TOKEN"] ?? "";
            var actual = context.HttpContext.Request.Headers.Authorization.ToString();
            if (expected.Length < 32 || actual.Length > 512 ||
                !CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes("Bearer " + expected), Encoding.UTF8.GetBytes(actual)))
                return Results.Unauthorized();
            return await next(context);
        });

        group.MapPost("/pet-image", async (PetImageRequest input, AiQuotaStore store, CancellationToken ct) =>
        {
            if (input.Step is not ("canonical" or "cartoon") || input.Fingerprint is null ||
                !Regex.IsMatch(input.Fingerprint, "^[a-f0-9]{64}$", RegexOptions.CultureInvariant))
                return Results.BadRequest(new { error = "invalid_input" });

            var (allowed, remainingStep) = await store.ReservePetImage(input.Fingerprint, input.Step, ct);
            return Results.Ok(new { allowed, remainingStep });
        });

        return app;
    }

    public sealed record PetImageRequest(string Step, string Fingerprint);
}
