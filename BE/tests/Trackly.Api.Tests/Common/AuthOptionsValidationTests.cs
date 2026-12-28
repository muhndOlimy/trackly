using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Trackly.Api.Common;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Common;

public class AuthOptionsValidationTests
{
    private static readonly Dictionary<string, string?> ValidSettings = new()
    {
        ["Auth:GoogleClientId"] = "client-id",
        ["Auth:SigningKey"] = TestApiFactory.SigningKey,
        ["Auth:Issuer"] = "issuer",
        ["Auth:Audience"] = "audience",
        ["Auth:TokenLifetimeDays"] = "7",
        ["Auth:MaxSessionDays"] = "30",
    };

    [Fact]
    public void ValidSettings_PassValidation()
    {
        var options = Resolve(ValidSettings);

        Assert.Equal(TimeSpan.FromDays(7), options.TokenLifetime);
        Assert.Equal(TimeSpan.FromDays(30), options.MaxSession);
    }

    [Theory]
    [InlineData("Auth:GoogleClientId", "")]
    [InlineData("Auth:SigningKey", "")]
    [InlineData("Auth:SigningKey", "0123456789012345678901234567890")] // 31 bytes
    [InlineData("Auth:Issuer", "")]
    [InlineData("Auth:Audience", "")]
    [InlineData("Auth:TokenLifetimeDays", "0")]
    [InlineData("Auth:MaxSessionDays", "0")]
    public void InvalidSetting_FailsValidation(string key, string value)
    {
        var settings = new Dictionary<string, string?>(ValidSettings) { [key] = value };

        Assert.Throws<OptionsValidationException>(() => Resolve(settings));
    }

    [Fact]
    public void App_WithEmptySigningKey_RefusesToStart()
    {
        using var factory = new TestApiFactory().WithWebHostBuilder(builder =>
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?> { ["Auth:SigningKey"] = "" })));

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains("SigningKey", exception.ToString());
    }

    [Fact]
    public void MaxSessionDays_DefaultsTo30WhenNotConfigured()
    {
        var settings = new Dictionary<string, string?>(ValidSettings);
        settings.Remove("Auth:MaxSessionDays");

        Assert.Equal(30, Resolve(settings).MaxSessionDays);
    }

    [Fact]
    public void App_WithEmptyConnectionString_RefusesToStart()
    {
        using var factory = new TestApiFactory().WithWebHostBuilder(builder =>
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?> { ["ConnectionStrings:Default"] = "" })));

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains("Default", exception.ToString());
    }

    private static AuthOptions Resolve(IDictionary<string, string?> settings)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddAppAuth();

        using var provider = services.BuildServiceProvider();
        return provider.GetRequiredService<IOptions<AuthOptions>>().Value;
    }
}
