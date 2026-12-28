using System.ComponentModel.DataAnnotations;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Trackly.Api.Common;

public sealed class AuthOptions
{
    public const string SectionName = "Auth";
    public const int MinSigningKeyBytes = 32;

    [Required]
    public string GoogleClientId { get; set; } = "";

    [Required]
    public string SigningKey { get; set; } = "";

    [Required]
    public string Issuer { get; set; } = "";

    [Required]
    public string Audience { get; set; } = "";

    // No default on purpose: a missing value binds to 0 and fails validation.
    [Range(1, 30)]
    public int TokenLifetimeDays { get; set; }

    // Absolute cap counted from the Google sign-in; sliding renewal can never extend past it.
    [Range(1, 365)]
    public int MaxSessionDays { get; set; } = 30;

    public TimeSpan TokenLifetime => TimeSpan.FromDays(TokenLifetimeDays);

    public TimeSpan MaxSession => TimeSpan.FromDays(MaxSessionDays);

    public bool HasStrongSigningKey => Encoding.UTF8.GetByteCount(SigningKey) >= MinSigningKeyBytes;

    public SymmetricSecurityKey CreateSigningKey() => new(Encoding.UTF8.GetBytes(SigningKey));
}
