namespace Trackly.Api.Data;

public sealed class User
{
    public const int MaxEmailLength = 320;
    public const int MaxDisplayNameLength = 256;

    public required Guid Id { get; init; }
    public required string GoogleSubject { get; init; }
    public required string Email { get; set; }
    public required string DisplayName { get; set; }
    public required DateTimeOffset CreatedAt { get; init; }
    public required DateTimeOffset LastSignInAt { get; set; }
}
