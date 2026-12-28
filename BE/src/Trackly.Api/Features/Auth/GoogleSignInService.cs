using Trackly.Api.Common;

namespace Trackly.Api.Features.Auth;

public sealed class GoogleSignInService(
    IGoogleTokenValidator googleTokenValidator,
    IUserStore userStore,
    ITokenIssuer tokenIssuer,
    TimeProvider timeProvider,
    ILogger<GoogleSignInService> logger)
{
    public async Task<AuthResponse?> SignInAsync(string idToken, CancellationToken cancellationToken)
    {
        var identity = await googleTokenValidator.ValidateAsync(idToken, cancellationToken);
        if (identity is null)
        {
            return null;
        }

        var user = await userStore.UpsertFromGoogleAsync(identity, cancellationToken);
        var issued = tokenIssuer.Issue(
            new UserClaims(user.Id, user.Email, user.DisplayName),
            timeProvider.GetUtcNow());

        logger.LogInformation("User {UserId} signed in with Google", user.Id);
        return new AuthResponse(issued.Token, issued.ExpiresAt, new UserProfile(user.Id, user.Email, user.DisplayName));
    }
}
