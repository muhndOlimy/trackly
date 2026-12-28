using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.IdentityModel.JsonWebTokens;
using Trackly.Api.Features.Auth;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Features;

public class AuthEndpointsTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task SignInWithGoogle_ValidToken_ReturnsAppTokenAndProfile()
    {
        factory.GoogleTokenValidator.Accept("google-token-a", new GoogleIdentity("sub-a", "a@example.com", "User A"));

        var response = await _client.PostAsJsonAsync("/auth/google", new GoogleSignInRequest("google-token-a"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(body);
        Assert.Equal("a@example.com", body.User.Email);
        Assert.Equal("User A", body.User.DisplayName);
        Assert.Equal(body.User.Id.ToString(), new JsonWebTokenHandler().ReadJsonWebToken(body.Token).Subject);
        var expected = DateTimeOffset.UtcNow.AddDays(7);
        Assert.InRange(body.ExpiresAt, expected.AddMinutes(-1), expected.AddMinutes(1));
    }

    [Fact]
    public async Task SignInWithGoogle_IssuedTokenAuthorizesProtectedRoutes()
    {
        factory.GoogleTokenValidator.Accept("google-token-b", new GoogleIdentity("sub-b", "b@example.com", "User B"));
        var signIn = await SignInAsync("google-token-b");

        var request = new HttpRequestMessage(HttpMethod.Get, "/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", signIn.Token);
        var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(signIn.User, await response.Content.ReadFromJsonAsync<UserProfile>());
    }

    [Fact]
    public async Task SignInWithGoogle_SameAccountTwice_KeepsUserIdAndUpdatesProfile()
    {
        factory.GoogleTokenValidator.Accept("google-token-c1", new GoogleIdentity("sub-c", "c@example.com", "Old Name"));
        factory.GoogleTokenValidator.Accept("google-token-c2", new GoogleIdentity("sub-c", "c@example.com", "New Name"));

        var first = await SignInAsync("google-token-c1");
        var second = await SignInAsync("google-token-c2");

        Assert.Equal(first.User.Id, second.User.Id);
        Assert.Equal("New Name", second.User.DisplayName);
    }

    [Fact]
    public async Task SignInWithGoogle_DifferentAccounts_GetDifferentUsers()
    {
        factory.GoogleTokenValidator.Accept("google-token-d", new GoogleIdentity("sub-d", "d@example.com", "User D"));
        factory.GoogleTokenValidator.Accept("google-token-e", new GoogleIdentity("sub-e", "e@example.com", "User E"));

        var d = await SignInAsync("google-token-d");
        var e = await SignInAsync("google-token-e");

        Assert.NotEqual(d.User.Id, e.User.Id);
    }

    [Fact]
    public async Task SignInWithGoogle_InvalidToken_Returns401()
    {
        var response = await _client.PostAsJsonAsync("/auth/google", new GoogleSignInRequest("rejected-token"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task SignInWithGoogle_MissingToken_Returns400(string? idToken)
    {
        var response = await _client.PostAsJsonAsync("/auth/google", new GoogleSignInRequest(idToken));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("A Google ID token is required.", await ReadIdTokenErrorAsync(response));
    }

    [Fact]
    public async Task SignInWithGoogle_OversizedToken_Returns400()
    {
        var idToken = new string('a', AuthEndpoints.MaxIdTokenLength + 1);

        var response = await _client.PostAsJsonAsync("/auth/google", new GoogleSignInRequest(idToken));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(
            $"The Google ID token must be at most {AuthEndpoints.MaxIdTokenLength} characters.",
            await ReadIdTokenErrorAsync(response));
    }

    private static async Task<string> ReadIdTokenErrorAsync(HttpResponseMessage response)
    {
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>();
        return Assert.Single(problem!.Errors["idToken"]);
    }

    private async Task<AuthResponse> SignInAsync(string idToken)
    {
        var response = await _client.PostAsJsonAsync("/auth/google", new GoogleSignInRequest(idToken));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>())!;
    }
}
