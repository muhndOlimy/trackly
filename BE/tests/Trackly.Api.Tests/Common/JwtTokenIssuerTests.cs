using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Trackly.Api.Common;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Common;

public class JwtTokenIssuerTests
{
    private static readonly IOptions<AuthOptions> Options = Microsoft.Extensions.Options.Options.Create(new AuthOptions
    {
        GoogleClientId = "client-id",
        SigningKey = TestApiFactory.SigningKey,
        Issuer = "issuer",
        Audience = "audience",
        TokenLifetimeDays = 7,
        MaxSessionDays = 30,
    });

    [Fact]
    public void Issue_CreatesHs256TokenWithUserClaimsAndConfiguredLifetime()
    {
        var now = new DateTimeOffset(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);
        var user = new UserClaims(Guid.NewGuid(), "owner@example.com", "مالك");

        var issued = new JwtTokenIssuer(Options, new FixedTimeProvider(now)).Issue(user, now);

        var jwt = new JsonWebTokenHandler().ReadJsonWebToken(issued.Token);
        Assert.Equal("HS256", jwt.Alg);
        Assert.Equal(user.UserId.ToString(), jwt.Subject);
        Assert.Equal("owner@example.com", jwt.GetClaim(UserClaims.EmailType).Value);
        Assert.Equal("مالك", jwt.GetClaim(UserClaims.NameType).Value);
        Assert.Equal("issuer", jwt.Issuer);
        Assert.Equal("audience", Assert.Single(jwt.Audiences));
        Assert.Equal(now.AddDays(7), issued.ExpiresAt);
        Assert.Equal(now.AddDays(7).UtcDateTime, jwt.ValidTo);
        Assert.Equal(now.ToUnixTimeSeconds().ToString(), jwt.GetClaim(UserClaims.AuthTimeType).Value);
    }

    [Fact]
    public void Issue_KeepsGivenAuthTimeAndCapsExpiryAtMaxSession()
    {
        var now = new DateTimeOffset(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);
        var authTime = now.AddDays(-28);

        var issued = new JwtTokenIssuer(Options, new FixedTimeProvider(now))
            .Issue(new UserClaims(Guid.NewGuid(), "owner@example.com", "Owner"), authTime);

        var jwt = new JsonWebTokenHandler().ReadJsonWebToken(issued.Token);
        Assert.Equal(authTime.AddDays(30), issued.ExpiresAt);
        Assert.Equal(authTime.AddDays(30).UtcDateTime, jwt.ValidTo);
        Assert.Equal(authTime.ToUnixTimeSeconds().ToString(), jwt.GetClaim(UserClaims.AuthTimeType).Value);
    }

    [Fact]
    public void Issue_TruncatesExpiryToWholeSeconds()
    {
        var now = new DateTimeOffset(2026, 12, 27, 10, 0, 0, 750, TimeSpan.Zero);

        var issued = new JwtTokenIssuer(Options, new FixedTimeProvider(now))
            .Issue(new UserClaims(Guid.NewGuid(), "owner@example.com", "Owner"), now);

        Assert.Equal(new DateTimeOffset(2027, 1, 3, 10, 0, 0, TimeSpan.Zero), issued.ExpiresAt);
    }
}
