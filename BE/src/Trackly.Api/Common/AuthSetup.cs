using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Trackly.Api.Features.Auth;

namespace Trackly.Api.Common;

public static class AuthSetup
{
    public static IServiceCollection AddAppAuth(this IServiceCollection services)
    {
        // Fail closed: the host refuses to start when the Auth section is missing or weak.
        services.AddOptions<AuthOptions>()
            .BindConfiguration(AuthOptions.SectionName)
            .ValidateDataAnnotations()
            .Validate(
                options => options.HasStrongSigningKey,
                $"Auth:SigningKey must be at least {AuthOptions.MinSigningKeyBytes} bytes.")
            .ValidateOnStart();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        // Configured from IOptions (not read eagerly) so tests and env vars override it reliably.
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<AuthOptions>>(ConfigureJwtBearer);

        // Every endpoint without explicit auth metadata requires a signed-in user.
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddSingleton<ITokenIssuer, JwtTokenIssuer>();
        services.AddScoped<SlidingRenewalJwtBearerEvents>();
        services.AddSingleton<IGoogleTokenValidator, GoogleTokenValidator>();
        services.AddScoped<IUserStore, EfUserStore>();
        services.AddScoped<GoogleSignInService>();

        return services;
    }

    private static void ConfigureJwtBearer(JwtBearerOptions jwt, IOptions<AuthOptions> authOptions)
    {
        var auth = authOptions.Value;

        // Keep raw claim names ("sub", "email", "name") instead of legacy SOAP claim URIs.
        jwt.MapInboundClaims = false;
        jwt.EventsType = typeof(SlidingRenewalJwtBearerEvents);
        jwt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = auth.Issuer,
            ValidAudience = auth.Audience,
            IssuerSigningKey = auth.CreateSigningKey(),
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            NameClaimType = UserClaims.NameType,
            ClockSkew = TimeSpan.FromSeconds(30),
        };
    }
}
