using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Trackly.Api.Features.Auth;

namespace Trackly.Api.Tests.Infrastructure;

// Runs the real pipeline in memory. Google and the user store are faked, so no network or DB is needed.
public class TestApiFactory : WebApplicationFactory<Program>
{
    public const string SigningKey = "test-signing-key-that-is-at-least-32-bytes";
    public const string Issuer = "trackly-api-test";
    public const string Audience = "trackly-app-test";

    public FakeGoogleTokenValidator GoogleTokenValidator { get; } = new();
    public FakeUserStore UserStore { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // "Testing" skips Development-only user-secrets, so the developer's real secrets never load here.
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                ["Auth:GoogleClientId"] = "test-client-id.apps.googleusercontent.com",
                ["Auth:SigningKey"] = SigningKey,
                ["Auth:Issuer"] = Issuer,
                ["Auth:Audience"] = Audience,
                ["Auth:TokenLifetimeDays"] = "7",
                ["Auth:MaxSessionDays"] = "30",
                // Never opened: the user store is faked, so no database is needed.
                ["ConnectionStrings:Default"] = "Host=localhost;Database=trackly-test",
            }));
        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IGoogleTokenValidator>();
            services.AddSingleton<IGoogleTokenValidator>(GoogleTokenValidator);
            services.RemoveAll<IUserStore>();
            services.AddSingleton<IUserStore>(UserStore);
        });
    }
}
