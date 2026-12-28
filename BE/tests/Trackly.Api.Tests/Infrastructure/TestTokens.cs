using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Trackly.Api.Common;

namespace Trackly.Api.Tests.Infrastructure;

// Builds app tokens with arbitrary times, keys and issuers to test validation edges.
public static class TestTokens
{
    public static string Create(
        Guid userId,
        DateTimeOffset issuedAt,
        TimeSpan lifetime,
        string signingKey = TestApiFactory.SigningKey,
        string issuer = TestApiFactory.Issuer,
        DateTimeOffset? authTime = null,
        string algorithm = SecurityAlgorithms.HmacSha256,
        string audience = TestApiFactory.Audience,
        bool includeAuthTime = true)
    {
        var claims = new UserClaims(userId, "owner@example.com", "Owner").ToClaims();
        if (includeAuthTime)
        {
            claims = claims.Append(UserClaims.CreateAuthTimeClaim(authTime ?? issuedAt));
        }

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = issuedAt.UtcDateTime,
            NotBefore = issuedAt.UtcDateTime,
            Expires = (issuedAt + lifetime).UtcDateTime,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
                algorithm),
        };

        return new JsonWebTokenHandler().CreateToken(descriptor);
    }

    public static string Fresh(Guid userId) =>
        Create(userId, DateTimeOffset.UtcNow.AddMinutes(-1), TimeSpan.FromDays(7));
}
