---
paths:
  - "BE/**"
---
# .NET (v10)
- Minimal APIs grouped by feature with `MapGroup`; no controllers.
- Nullable reference types on; fix warnings.
- async all the way; pass CancellationToken; no `.Result` or `.Wait()`.
- Thin endpoints; business logic in services; constructor DI.
- Request/response DTOs, never EF entities.
- EF Core: AsNoTracking for reads, avoid N+1, paginate lists.
- ProblemDetails for errors; ILogger with structured templates.
- Ask before adding or changing migrations.
