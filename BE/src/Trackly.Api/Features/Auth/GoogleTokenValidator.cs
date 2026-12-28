using Google.Apis.Auth;
using Microsoft.Extensions.Options;
using Trackly.Api.Common;
using Trackly.Api.Data;

namespace Trackly.Api.Features.Auth;

public sealed record GoogleIdentity(string Subject, string Email, string DisplayName);

// Behind an interface so endpoint tests can fake Google.
public interface IGoogleTokenValidator
{
    Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken cancellationToken);
}

public sealed class GoogleTokenValidator(IOptions<AuthOptions> options, ILogger<GoogleTokenValidator> logger)
    : IGoogleTokenValidator
{
    public async Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken cancellationToken)
    {
        var settings = new GoogleJsonWebSignature.ValidationSettings
        {
            Audience = [options.Value.GoogleClientId],
        };

        GoogleJsonWebSignature.Payload payload;
        try
        {
            // The library has no CancellationToken overload; WaitAsync stops waiting if the request is aborted.
            payload = await GoogleJsonWebSignature.ValidateAsync(idToken, settings).WaitAsync(cancellationToken);
        }
        catch (InvalidJwtException exception)
        {
            logger.LogWarning("Rejected Google ID token: {Reason}", exception.Message);
            return null;
        }

        var identity = ToIdentity(payload);
        if (identity is null)
        {
            logger.LogWarning(
                "Rejected Google ID token for subject {GoogleSubject}: email missing, unverified or too long",
                payload.Subject);
        }

        return identity;
    }

    // Public so it can be tested without calling Google. Values are cut to the column sizes in Users.
    public static GoogleIdentity? ToIdentity(GoogleJsonWebSignature.Payload payload)
    {
        if (!payload.EmailVerified
            || string.IsNullOrWhiteSpace(payload.Email)
            || payload.Email.Length > User.MaxEmailLength)
        {
            return null;
        }

        var displayName = string.IsNullOrWhiteSpace(payload.Name) ? payload.Email : payload.Name;
        return new GoogleIdentity(payload.Subject, payload.Email, Truncate(displayName, User.MaxDisplayNameLength));
    }

    private static string Truncate(string value, int maxLength)
    {
        if (value.Length <= maxLength)
        {
            return value;
        }

        // Do not cut a surrogate pair in half: the database would reject the invalid text.
        var length = char.IsLowSurrogate(value[maxLength]) ? maxLength - 1 : maxLength;
        return value[..length];
    }
}
