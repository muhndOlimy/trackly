using System.ComponentModel.DataAnnotations;

namespace Trackly.Api.Data;

// Binds the "ConnectionStrings" section; only here so startup can fail when the value is missing.
public sealed class DatabaseOptions
{
    public const string SectionName = "ConnectionStrings";

    [Required]
    public string Default { get; set; } = "";
}
