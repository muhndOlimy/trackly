using Trackly.Api.Features.Health;

namespace Trackly.Api.Tests.Features;

public class HealthEndpointsTests
{
    [Fact]
    public void GetHealth_ReturnsOkWithCurrentTime()
    {
        var now = new DateTimeOffset(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);

        var result = HealthEndpoints.GetHealth(new FixedTimeProvider(now));

        Assert.Equal("ok", result.Value!.Status);
        Assert.Equal(now, result.Value.Time);
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
