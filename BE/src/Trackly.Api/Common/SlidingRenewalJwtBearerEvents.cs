using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;

namespace Trackly.Api.Common;

// Runs only after a token passed validation. It enforces the absolute session cap, and past half
// the token's lifetime it adds a fresh token to the response so an active user stays signed in.
public sealed class SlidingRenewalJwtBearerEvents(
    ITokenIssuer tokenIssuer,
    TimeProvider timeProvider,
    IOptions<AuthOptions> options) : JwtBearerEvents
{
    public const string RefreshedTokenHeader = "X-Refreshed-Token";

    public override Task TokenValidated(TokenValidatedContext context)
    {
        if (context.Principal is null)
        {
            return base.TokenValidated(context);
        }

        var now = timeProvider.GetUtcNow();
        var authTime = UserClaims.AuthTimeFromPrincipal(context.Principal);
        if (authTime is null || now - authTime.Value >= options.Value.MaxSession)
        {
            // Never renewed: the user must sign in with Google again.
            context.Fail("The session reached its maximum age.");
            return Task.CompletedTask;
        }

        if (IsPastHalfLife(context.SecurityToken.ValidTo, now))
        {
            var renewed = tokenIssuer.Issue(UserClaims.FromPrincipal(context.Principal), authTime.Value);
            // Near the cap a renewal cannot extend the session, so it is not worth sending.
            if (renewed.ExpiresAt.UtcDateTime > context.SecurityToken.ValidTo)
            {
                context.Response.Headers[RefreshedTokenHeader] = renewed.Token;
            }
        }

        return base.TokenValidated(context);
    }

    private bool IsPastHalfLife(DateTime validToUtc, DateTimeOffset now) =>
        validToUtc - now.UtcDateTime <= options.Value.TokenLifetime / 2;
}
