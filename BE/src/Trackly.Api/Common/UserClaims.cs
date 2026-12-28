using System.Globalization;
using System.Security.Claims;

namespace Trackly.Api.Common;

// The single place that maps a user to JWT claims and back.
public sealed record UserClaims(Guid UserId, string Email, string DisplayName)
{
    public const string SubjectType = "sub";
    public const string EmailType = "email";
    public const string NameType = "name";
    public const string AuthTimeType = "auth_time";

    public IEnumerable<Claim> ToClaims() =>
    [
        new Claim(SubjectType, UserId.ToString()),
        new Claim(EmailType, Email),
        new Claim(NameType, DisplayName),
    ];

    public static UserClaims FromPrincipal(ClaimsPrincipal principal)
    {
        if (!Guid.TryParse(principal.FindFirst(SubjectType)?.Value, out var userId))
        {
            throw new InvalidOperationException("The authenticated user has no valid 'sub' claim.");
        }

        return new UserClaims(
            userId,
            principal.FindFirst(EmailType)?.Value ?? "",
            principal.FindFirst(NameType)?.Value ?? "");
    }

    // The time of the Google sign-in, in Unix seconds. Null when missing or malformed.
    public static DateTimeOffset? AuthTimeFromPrincipal(ClaimsPrincipal principal) =>
        long.TryParse(
            principal.FindFirst(AuthTimeType)?.Value,
            NumberStyles.None,
            CultureInfo.InvariantCulture,
            out var seconds)
            ? DateTimeOffset.FromUnixTimeSeconds(seconds)
            : null;

    public static Claim CreateAuthTimeClaim(DateTimeOffset authTime) =>
        new(AuthTimeType, authTime.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture), ClaimValueTypes.Integer64);
}
