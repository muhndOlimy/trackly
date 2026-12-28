using Microsoft.AspNetCore.Http.HttpResults;
using Trackly.Api.Common;

namespace Trackly.Api.Features.Auth;

public static class AuthEndpoints
{
    // Google ID tokens are about 1-2 KB; the cap rejects junk before it reaches the validator.
    public const int MaxIdTokenLength = 8192;

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/auth").WithTags("Auth");

        group.MapPost("/google", SignInWithGoogle)
            .WithName("SignInWithGoogle")
            .AllowAnonymous();

        // No AllowAnonymous: protected by the fallback policy like every other route.
        group.MapGet("/me", GetCurrentUser)
            .WithName("GetCurrentUser");

        return app;
    }

    public static async Task<Results<Ok<AuthResponse>, ValidationProblem, ProblemHttpResult>> SignInWithGoogle(
        GoogleSignInRequest request,
        GoogleSignInService signInService,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.IdToken))
        {
            return IdTokenProblem("A Google ID token is required.");
        }

        if (request.IdToken.Length > MaxIdTokenLength)
        {
            return IdTokenProblem($"The Google ID token must be at most {MaxIdTokenLength} characters.");
        }

        var response = await signInService.SignInAsync(request.IdToken, cancellationToken);
        if (response is null)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Google sign-in failed.",
                detail: "The Google ID token is invalid or expired, or its email is not verified.");
        }

        return TypedResults.Ok(response);
    }

    private static ValidationProblem IdTokenProblem(string message) =>
        TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["idToken"] = [message] });

    public static Ok<UserProfile> GetCurrentUser(ICurrentUser currentUser) =>
        TypedResults.Ok(new UserProfile(currentUser.Id, currentUser.Email, currentUser.DisplayName));
}

public sealed record GoogleSignInRequest(string? IdToken);

public sealed record AuthResponse(string Token, DateTimeOffset ExpiresAt, UserProfile User);

public sealed record UserProfile(Guid Id, string Email, string DisplayName);
