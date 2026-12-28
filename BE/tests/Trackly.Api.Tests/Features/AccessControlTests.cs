using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Trackly.Api.Common;
using Trackly.Api.Features.Auth;
using Trackly.Api.Tests.Infrastructure;

namespace Trackly.Api.Tests.Features;

public class AccessControlTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Me_WithoutToken_Returns401WithBearerChallenge()
    {
        var response = await GetMeAsync(token: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Contains(response.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
    }

    [Fact]
    public async Task Me_WithGarbageToken_Returns401()
    {
        var response = await GetMeAsync("not-a-jwt");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithExpiredToken_Returns401()
    {
        var token = TestTokens.Create(Guid.NewGuid(), DateTimeOffset.UtcNow.AddDays(-8), TimeSpan.FromDays(7));

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithTokenSignedByAnotherKey_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(),
            DateTimeOffset.UtcNow.AddMinutes(-1),
            TimeSpan.FromDays(7),
            signingKey: "another-signing-key-that-is-at-least-32-bytes");

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithTokenFromAnotherIssuer_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(), DateTimeOffset.UtcNow.AddMinutes(-1), TimeSpan.FromDays(7), issuer: "someone-else");

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithValidToken_Returns200WithProfileFromClaims()
    {
        var userId = Guid.NewGuid();

        var response = await GetMeAsync(TestTokens.Fresh(userId));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var profile = await response.Content.ReadFromJsonAsync<UserProfile>();
        Assert.Equal(new UserProfile(userId, "owner@example.com", "Owner"), profile);
    }

    [Fact]
    public async Task UnmappedRoute_WithoutToken_Returns401()
    {
        var response = await _client.GetAsync("/expenses");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task FreshToken_DoesNotGetRefreshedTokenHeader()
    {
        var response = await GetMeAsync(TestTokens.Fresh(Guid.NewGuid()));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader));
    }

    [Fact]
    public async Task TokenPastHalfLife_GetsRefreshedTokenThatWorks()
    {
        var userId = Guid.NewGuid();
        var oldToken = TestTokens.Create(userId, DateTimeOffset.UtcNow.AddDays(-4), TimeSpan.FromDays(7));

        var response = await GetMeAsync(oldToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader, out var values));
        var renewedResponse = await GetMeAsync(Assert.Single(values));
        Assert.Equal(HttpStatusCode.OK, renewedResponse.StatusCode);
        Assert.False(renewedResponse.Headers.Contains(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader));
        var profile = await renewedResponse.Content.ReadFromJsonAsync<UserProfile>();
        Assert.Equal(userId, profile!.Id);
    }

    [Fact]
    public async Task Me_WithTokenUsingAnotherAlgorithm_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(),
            DateTimeOffset.UtcNow.AddMinutes(-1),
            TimeSpan.FromDays(7),
            signingKey: TestApiFactory.SigningKey + TestApiFactory.SigningKey,
            algorithm: SecurityAlgorithms.HmacSha512);

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithWrongAudience_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(), DateTimeOffset.UtcNow.AddMinutes(-1), TimeSpan.FromDays(7), audience: "another-app");

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithTokenWithoutAuthTime_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(), DateTimeOffset.UtcNow.AddMinutes(-1), TimeSpan.FromDays(7), includeAuthTime: false);

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithTokenPastSessionCap_Returns401()
    {
        var token = TestTokens.Create(
            Guid.NewGuid(),
            DateTimeOffset.UtcNow.AddHours(-1),
            TimeSpan.FromDays(7),
            authTime: DateTimeOffset.UtcNow.AddDays(-31));

        var response = await GetMeAsync(token);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader));
    }

    [Fact]
    public async Task Renewal_KeepsAuthTimeAndNeverExtendsPastSessionCap()
    {
        var authTime = DateTimeOffset.UtcNow.AddDays(-25);
        var oldToken = TestTokens.Create(
            Guid.NewGuid(), DateTimeOffset.UtcNow.AddDays(-4), TimeSpan.FromDays(7), authTime: authTime);

        var response = await GetMeAsync(oldToken);

        Assert.True(response.Headers.TryGetValues(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader, out var values));
        var renewed = new JsonWebTokenHandler().ReadJsonWebToken(Assert.Single(values));
        var expectedAuthTime = authTime.ToUnixTimeSeconds();
        Assert.Equal(expectedAuthTime.ToString(), renewed.GetClaim(UserClaims.AuthTimeType).Value);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(expectedAuthTime).AddDays(30).UtcDateTime, renewed.ValidTo);
    }

    [Fact]
    public async Task Renewal_WhenItCannotExtendTheSession_IsNotSent()
    {
        var oldToken = TestTokens.Create(
            Guid.NewGuid(),
            DateTimeOffset.UtcNow.AddDays(-4),
            TimeSpan.FromDays(7),
            authTime: DateTimeOffset.UtcNow.AddDays(-28));

        var response = await GetMeAsync(oldToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.False(response.Headers.Contains(SlidingRenewalJwtBearerEvents.RefreshedTokenHeader));
    }

    private Task<HttpResponseMessage> GetMeAsync(string? token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/auth/me");
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return _client.SendAsync(request);
    }
}
