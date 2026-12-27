using Microsoft.AspNetCore.Http.HttpResults;

namespace Trackly.Api.Features.Health;

public static class HealthEndpoints
{
    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        // Public and database-free on purpose: it is used to wake the Render instance,
        // and touching Neon here would wake the database too.
        app.MapGet("/health", GetHealth)
            .WithName("GetHealth")
            .AllowAnonymous();

        return app;
    }

    public static Ok<HealthResponse> GetHealth(TimeProvider timeProvider) =>
        TypedResults.Ok(new HealthResponse("ok", timeProvider.GetUtcNow()));
}

public sealed record HealthResponse(string Status, DateTimeOffset Time);
