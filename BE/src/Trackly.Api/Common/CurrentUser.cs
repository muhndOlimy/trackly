namespace Trackly.Api.Common;

// Future features inject ICurrentUser to scope every query by the signed-in user's Id.
public interface ICurrentUser
{
    Guid Id { get; }
    string Email { get; }
    string DisplayName { get; }
}

public sealed class CurrentUser(IHttpContextAccessor httpContextAccessor) : ICurrentUser
{
    private UserClaims? _claims;

    private UserClaims Claims => _claims ??= UserClaims.FromPrincipal(
        httpContextAccessor.HttpContext?.User
        ?? throw new InvalidOperationException("ICurrentUser is only available during an HTTP request."));

    public Guid Id => Claims.UserId;
    public string Email => Claims.Email;
    public string DisplayName => Claims.DisplayName;
}
