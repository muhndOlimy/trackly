using System.Collections.Concurrent;
using Trackly.Api.Data;
using Trackly.Api.Features.Auth;

namespace Trackly.Api.Tests.Infrastructure;

public sealed class FakeUserStore : IUserStore
{
    private readonly ConcurrentDictionary<string, User> _usersBySubject = new();

    public Task<User> UpsertFromGoogleAsync(GoogleIdentity identity, CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        var user = _usersBySubject.AddOrUpdate(
            identity.Subject,
            _ => new User
            {
                Id = Guid.NewGuid(),
                GoogleSubject = identity.Subject,
                Email = identity.Email,
                DisplayName = identity.DisplayName,
                CreatedAt = now,
                LastSignInAt = now,
            },
            (_, existing) =>
            {
                existing.Email = identity.Email;
                existing.DisplayName = identity.DisplayName;
                existing.LastSignInAt = now;
                return existing;
            });

        return Task.FromResult(user);
    }
}
