namespace Trackly.Api.Common;

public static class CorsSetup
{
    public const string PolicyName = "Frontend";

    // Origins come from configuration (Cors:AllowedOrigins) so the Cloudflare Pages URL
    // can be set per environment without a code change.
    public static IServiceCollection AddAppCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

        services.AddCors(options => options.AddPolicy(PolicyName, policy => policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            // Browsers hide non-standard response headers from JS unless they are exposed.
            .WithExposedHeaders(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader)));

        return services;
    }
}
