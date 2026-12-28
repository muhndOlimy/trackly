using Microsoft.AspNetCore.Hosting;
using Trackly.Api.Common;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Features;

public class CorsTests
{
    private const string AllowedOrigin = "http://localhost:4200";

    [Fact]
    public async Task AllowedOrigin_CanReadTheRefreshedTokenHeader()
    {
        using var factory = new TestApiFactory().WithWebHostBuilder(builder =>
            builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin));
        var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.Add("Origin", AllowedOrigin);

        var response = await factory.CreateClient().SendAsync(request);

        Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Contains(
            SlidingRenewalJwtBearerEvents.RefreshedTokenHeader,
            Assert.Single(response.Headers.GetValues("Access-Control-Expose-Headers")));
    }

    [Fact]
    public async Task UnknownOrigin_GetsNoCorsHeaders()
    {
        using var factory = new TestApiFactory().WithWebHostBuilder(builder =>
            builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin));
        var request = new HttpRequestMessage(HttpMethod.Get, "/health");
        request.Headers.Add("Origin", "https://evil.example.com");

        var response = await factory.CreateClient().SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }
}
