using Microsoft.EntityFrameworkCore;
using Trackly.Api.Data;

namespace Trackly.Api.Features.Auth;

// Behind an interface so endpoint tests run without a database.
public interface IUserStore
{
    Task<User> UpsertFromGoogleAsync(GoogleIdentity identity, CancellationToken cancellationToken);
}

public sealed class EfUserStore(AppDbContext db, TimeProvider timeProvider) : IUserStore
{
    public async Task<User> UpsertFromGoogleAsync(GoogleIdentity identity, CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        // Tracked (no AsNoTracking) on purpose: the row is updated below.
        var user = await db.Users.SingleOrDefaultAsync(u => u.GoogleSubject == identity.Subject, cancellationToken);

        if (user is null)
        {
            user = new User
            {
                Id = Guid.CreateVersion7(now),
                GoogleSubject = identity.Subject,
                Email = identity.Email,
                DisplayName = identity.DisplayName,
                CreatedAt = now,
                LastSignInAt = now,
            };
            db.Users.Add(user);
        }
        else
        {
            user.Email = identity.Email;
            user.DisplayName = identity.DisplayName;
            user.LastSignInAt = now;
        }

        await db.SaveChangesAsync(cancellationToken);
        return user;
    }
}
