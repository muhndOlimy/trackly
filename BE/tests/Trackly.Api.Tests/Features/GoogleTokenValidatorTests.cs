using Google.Apis.Auth;
using Trackly.Api.Data;
using Trackly.Api.Features.Auth;

namespace Trackly.Api.Tests.Features;

public class GoogleTokenValidatorTests
{
    private static GoogleJsonWebSignature.Payload CreatePayload(string email = "a@example.com", string? name = "User A") =>
        new() { Subject = "sub-a", Email = email, EmailVerified = true, Name = name };

    [Fact]
    public void ToIdentity_ValidPayload_MapsFields()
    {
        var identity = GoogleTokenValidator.ToIdentity(CreatePayload());

        Assert.Equal(new GoogleIdentity("sub-a", "a@example.com", "User A"), identity);
    }

    [Fact]
    public void ToIdentity_MissingName_FallsBackToEmail()
    {
        var identity = GoogleTokenValidator.ToIdentity(CreatePayload(name: " "));

        Assert.Equal("a@example.com", identity!.DisplayName);
    }

    [Fact]
    public void ToIdentity_UnverifiedEmail_ReturnsNull()
    {
        var payload = CreatePayload();
        payload.EmailVerified = false;

        Assert.Null(GoogleTokenValidator.ToIdentity(payload));
    }

    [Fact]
    public void ToIdentity_TooLongEmail_ReturnsNull()
    {
        var email = new string('a', User.MaxEmailLength) + "@example.com";

        Assert.Null(GoogleTokenValidator.ToIdentity(CreatePayload(email)));
    }

    [Fact]
    public void ToIdentity_TooLongName_IsTruncatedToTheColumnSize()
    {
        var identity = GoogleTokenValidator.ToIdentity(CreatePayload(name: new string('n', 1000)));

        Assert.Equal(User.MaxDisplayNameLength, identity!.DisplayName.Length);
    }

    [Fact]
    public void ToIdentity_TruncationNeverSplitsASurrogatePair()
    {
        var name = new string('n', User.MaxDisplayNameLength - 1) + "😀";

        var identity = GoogleTokenValidator.ToIdentity(CreatePayload(name: name));

        Assert.Equal(User.MaxDisplayNameLength - 1, identity!.DisplayName.Length);
    }
}
