# 0004: Dashboard on `app.kode.eus`

**Status:** Accepted

## Context

Logged-in features (dashboard, settings, API) need a session cookie. Public pages show content written by users (bio pages) and must be fast, cacheable and cookie-free.

## Decision

The dashboard, sign-in and API live on `app.kode.eus`. The session cookie is host-only on `app.kode.eus`. Public content stays on `kode.eus`. The API is served from `app.kode.eus/api`, so no cross-origin setup is needed.

## Alternatives considered

- **`kode.eus/dashboard`.** Simpler to deploy, but the session cookie would be sent to every bio page and redirect, and a bug in a bio page theme could reach a logged-in session on the same origin.

## Consequences

- A bug in user content on `kode.eus` can't read or use dashboard sessions.
- "No cookies on public pages" is literally true and easy to check.
- Public pages are easier to cache at the edge.
- Whether `app.kode.eus` is the same Next.js deployment with host-based routing or a separate one is still open.
