# Review Checklist (edit to match your team)

- Does it do what the PR description says? No extra scope.
- Follows the project rules in CLAUDE.md and existing patterns.
- Reuses existing services and components; no duplication.
- Security: input validation, authorization, no secrets.
- Errors and edge cases are handled.
- Database: N+1 queries, missing indexes, risky migrations.
- Frontend: loading and error states, unsubscribed observables,
  unnecessary re-renders.
- Tests cover the new behavior.
- New dependencies or changes to `.claude/` or CI are flagged.
- PR targets `develop`.
