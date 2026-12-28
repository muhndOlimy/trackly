using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Trackly.Api.Data;

public static class DatabaseSetup
{
    public static IServiceCollection AddAppDatabase(this IServiceCollection services)
    {
        // Fail closed: a missing connection string stops startup instead of causing a 500 on first sign-in.
        // This only reads configuration; it never opens a connection.
        services.AddOptions<DatabaseOptions>()
            .BindConfiguration(DatabaseOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        // The options lambda runs when a DbContext is first created, not at startup,
        // so /health never opens a connection and Neon can stay asleep.
        // It reads the validated options, so the value that is checked is the value that is used.
        services.AddDbContext<AppDbContext>((provider, options) => options.UseNpgsql(
            provider.GetRequiredService<IOptions<DatabaseOptions>>().Value.Default,
            npgsql => npgsql.EnableRetryOnFailure()));

        return services;
    }
}
