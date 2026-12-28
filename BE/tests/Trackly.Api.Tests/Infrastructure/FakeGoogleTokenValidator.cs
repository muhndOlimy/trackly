using System.Collections.Concurrent;
using Trackly.Api.Features.Auth;

namespace Trackly.Api.Tests.Infrastructure;

public sealed class FakeGoogleTokenValidator : IGoogleTokenValidator
{
    private readonly ConcurrentDictionary<string, GoogleIdentity> _identities = new();

    public void Accept(string idToken, GoogleIdentity identity) => _identities[idToken] = identity;

    public Task<GoogleIdentity?> ValidateAsync(string idToken, CancellationToken cancellationToken) =>
        Task.FromResult(_identities.TryGetValue(idToken, out var identity) ? identity : null);
}
