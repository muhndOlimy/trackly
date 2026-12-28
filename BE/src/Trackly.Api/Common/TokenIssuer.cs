using System.Security.Claims;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Trackly.Api.Common;

public sealed record IssuedToken(string Token, DateTimeOffset ExpiresAt);

public interface ITokenIssuer
{
    // authTime is the Google sign-in time; renewals pass the original value so the session cap holds.
    IssuedToken Issue(UserClaims user, DateTimeOffset authTime);
}

public sealed class JwtTokenIssuer(IOptions<AuthOptions> options, TimeProvider timeProvider) : ITokenIssuer
{
    private readonly JsonWebTokenHandler _handler = new();

    public IssuedToken Issue(UserClaims user, DateTimeOffset authTime)
    {
        var auth = options.Value;
        // JWT times are whole seconds; truncating keeps ExpiresAt equal to the token's exp claim.
        var issuedAt = DateTimeOffset.FromUnixTimeSeconds(timeProvider.GetUtcNow().ToUnixTimeSeconds());
        var authTimeSeconds = DateTimeOffset.FromUnixTimeSeconds(authTime.ToUnixTimeSeconds());
        var expiresAt = Earliest(issuedAt + auth.TokenLifetime, authTimeSeconds + auth.MaxSession);

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = auth.Issuer,
            Audience = auth.Audience,
            Subject = new ClaimsIdentity(user.ToClaims().Append(UserClaims.CreateAuthTimeClaim(authTimeSeconds))),
            IssuedAt = issuedAt.UtcDateTime,
            NotBefore = issuedAt.UtcDateTime,
            Expires = expiresAt.UtcDateTime,
            SigningCredentials = new SigningCredentials(auth.CreateSigningKey(), SecurityAlgorithms.HmacSha256),
        };

        return new IssuedToken(_handler.CreateToken(descriptor), expiresAt);
    }

    private static DateTimeOffset Earliest(DateTimeOffset first, DateTimeOffset second) =>
        first <= second ? first : second;
}
