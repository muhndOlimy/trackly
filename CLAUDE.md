# Project Rules: Trackly (Personal Expense Tracker)

A PWA for one user on iPhone. It logs expenses from chat text, voice notes and receipt photos.
AI turns the input into a draft, the user confirms it, and then it is saved.
Full spec: `Project.pdf` (features F1–F10, built in that order).

## Rules files
Stack rules live in `.claude/rules/` and load automatically:
- `clean-code.md`: always
- `angular.md`: when working in `FE/`
- `dotnet.md`: when working in `BE/`

## Stack
- **Frontend:** Angular 22 PWA on Cloudflare Pages. Standalone components, zoneless, signals,
  `httpResource` for reads, Signal Forms for forms. TypeScript strict.
- **Backend:** .NET 10 Web API with Minimal APIs, in Docker on Render (free tier).
- **Database:** PostgreSQL on Neon (free plan) through EF Core + Npgsql, with migrations.
- **AI:** Gemini API free tier, Flash-Lite model, structured JSON output. Called **only from the backend**.
- **Capture outside the app:** Apple Shortcuts (Siri, Home Screen button, share sheet).
- **Cost:** free tiers only. Do not add anything that needs a credit card or a paid plan.

## Commands
- Frontend (in `FE/`): `npm install`, `npm start` (dev env), `npm test` (Vitest), `npm run build` (prod env)
- Frontend env files: `FE/src/environments/environment.ts` (prod) and `environment.development.ts` (dev). Public values only.
- Backend (in `BE/`): `dotnet build`, `dotnet test`, `dotnet run --project src/Trackly.Api` (http://localhost:5080)
- Backend Docker (in `BE/`): `docker build -t trackly-api .`, `docker run -p 8080:8080 trackly-api`
- Local secrets: `dotnet user-secrets set "Gemini:ApiKey" "<value>" --project src/Trackly.Api`.
  Config keys live in `appsettings.json` with empty values; on Render set them as env vars (`Gemini__ApiKey`).
- Migrations: `dotnet ef migrations add <Name>`, `dotnet ef database update`

## Frontend conventions (project-specific)
- Design mobile first and support RTL for Arabic text (`dir="auto"` on user text).
- Every data view has loading, empty and error states.
- Never call Gemini or hold secrets in the frontend.

## Backend conventions (project-specific)
- Validate all input on the backend.
- Every route except `GET /health` requires authentication. Validate the Google ID token on every
  request and allow only the one configured email.
- `/shortcuts/expense` uses its own token from an env var. That token may only create expenses.
- `/health` must not touch the database, because Neon sleeps after 5 idle minutes.
- Retry transient DB connection errors (Npgsql `EnableRetryOnFailure`).
- Keep the Gemini model ID and limits in configuration, never hard-coded.
- `/parse/*` endpoints return a draft and **save nothing**.

## Data rules
- Store money as `decimal` / `numeric`. **Never use float or double.**
- Saving is idempotent: the client generates the expense `Id` (uuid), so a retry never adds a second row.
- Delete is a soft delete (`IsDeleted`). Deleted rows are hidden from lists and totals.
- Dates use the `Africa/Cairo` time zone, including month boundaries. Default currency is `EGP`.
  Totals for different currencies stay separate.
- `Source` is one of: `manual`, `chat`, `voice`, `receipt`, `shortcut`.
- Inactive categories stay on old expenses but are not offered for new ones.

## AI rules
- Input may be Egyptian Arabic, English or mixed, including Arabic digits and number words.
- In the app, the user always confirms a draft before it is saved. Never invent a missing amount.
- Shortcuts have no confirmation card, so save only confident results.
- When the AI fails or hits a rate limit, keep the user's input and offer the manual form.
- Do not send sensitive data to Gemini (free-tier content may be used by Google). Crop card numbers
  from receipts. Receipt images are not stored in v1.

## About the developer
- Knows Angular well and is new to .NET. In backend work, briefly explain .NET idioms
  (DI, EF Core, middleware, configuration) when you introduce them.

## Conventions
- Follow the patterns already used in the codebase.
- Add or update tests for every behavior change.
- Planner output per feature: scope, assumptions, API and data changes, implementation steps,
  test cases, open questions.

## Never
- Never commit secrets or `.env` files. Secrets live only in environment variables.
- Never push to `develop` or `main`, and never merge a PR.
- All PRs target `develop`.
- Never add a dependency without asking.
