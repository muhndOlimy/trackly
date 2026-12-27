---
paths:
  - "FE/**"
---
# Angular (v22)
- Check the Angular version in package.json first.
- Standalone components; do not set `standalone: true` (v20+). No NgModules.
- Zoneless: no zone.js, no `NgZone`. OnPush change detection (default from v22).
- Signals for state, `computed` for derived state, `linkedSignal` for writable derived state.
  No `BehaviorSubject` for state.
- `input()`, `output()`, `model()`, `inject()`; native `@if` / `@for` / `@switch`.
- `httpResource` for GET data; `HttpClient` only for mutations (POST/PUT/DELETE).
- Signal Forms for every form (`@angular/forms/signals`); no Reactive or template-driven forms.
- Lazy-load feature routes.
- Keep HTTP and business logic in services.
- If you use RxJS, unsubscribe with `takeUntilDestroyed`.
