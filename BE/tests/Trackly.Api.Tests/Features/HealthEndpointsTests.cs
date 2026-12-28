using System.Net;
using Trackly.Api.Features.Health;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Features;

public class HealthEndpointsTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    [Fact]
    public void GetHealth_ReturnsOkWithCurrentTime()
    {
        var now = new DateTimeOffset(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);

        var result = HealthEndpoints.GetHealth(new FixedTimeProvider(now));

        Assert.Equal("ok", result.Value!.Status);
        Assert.Equal(now, result.Value.Time);
    }

    [Fact]
    public async Task Health_WithoutToken_Returns200()
    {
        var response = await factory.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
