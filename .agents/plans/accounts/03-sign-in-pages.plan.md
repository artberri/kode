<!-- Board: ./board.md -->

# Plan: Sign-in pages

**Issue:** #11 (epic #10)

## Goal

Put sign-up and sign-in on `app.kode.eus`: the forms, the page to type the code, the cookies, and a dashboard that only signed-in people reach and can sign out of. With this plan, #11 is done.

## Behaviour

- **B1.** The sign-up and sign-in pages each take an email address and, whatever the account state, show the same "check your email" state, which leads to the page for typing the code. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("%s: answers the same whether the address has an account or not", "sign-up: sets the challenge cookie and goes to the code page"); `src/accounts/infrastructure/ui/__tests__/request-form.test.tsx` ("%s: posts the address with the %s button")
- **B2.** Asking sets a challenge cookie holding the challenge id: `HttpOnly`, `Secure`, `SameSite=Lax`, host-only on the app host, path `/`, lasting as long as the challenge. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("sign-up: sets the challenge cookie and goes to the code page")
- **B3.** The right code typed in the browser that asked signs in and lands on the dashboard; a wrong, expired or used code shows the same error, and the page offers to ask again. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("signs in with the right code: sets the session cookie, clears the challenge's, goes to the dashboard", "fails a wrong code, keeping what was typed, and the challenge cookie", "fails a used code the same way"); `src/accounts/infrastructure/ui/__tests__/code-form.test.tsx` ("says the code failed, announced and tied to the field, and offers to ask again")
- **B4.** The code page without a challenge cookie redirects to the sign-in page, and a code posted without one fails like a wrong code. — _proved by:_ `src/accounts/infrastructure/web/__tests__/code-page-redirect.test.ts` ("sends a browser with no challenge cookie to the sign-in page"); `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("fails like a wrong code in a browser with no challenge cookie")
- **B5.** Signing in sets the session cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, host-only on the app host, path `/`, expiring at the session's 90-day cap) and clears the challenge cookie. The cookie never changes after sign-in: the 14-day idle limit is enforced on the server, and a session expired there counts as signed out. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("signs in with the right code: sets the session cookie, clears the challenge's, goes to the dashboard") (the idle limit: plan 01's `CurrentSession` tests); `src/accounts/infrastructure/web/__tests__/session-handlers.acceptance.test.ts` ("renews a session used after a day in the store, and leaves its cookie as it was", "sends a browser whose session was idle 15 days to the sign-in page")
- **B6.** No cookie is ever set on `kode.eus`: the site's pages answer with no `Set-Cookie`. — _proved by:_ `scripts/check-hosts.sh` (`bun run check:hosts`), which fails on any `Set-Cookie` from either host
- **B7.** Every state-changing request on the app host whose `Origin` is missing or isn't the app host is refused, and nothing changes. (Next.js refuses a foreign `Origin` but lets a missing one through.) — _proved by:_ `src/shared/routing/__tests__/same-origin.test.ts` ("refuses a request with no Origin", "refuses a post from %s"); `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("refuses a request with %s, and nothing changes", "refuses a code posted with %s, and nothing changes")
- **B8.** A signed-out visit to any dashboard page goes to the sign-in page; a signed-in visit to the sign-up or sign-in page goes to the dashboard. — _proved by:_ `src/accounts/infrastructure/web/__tests__/session-handlers.acceptance.test.ts` ("sends a browser with no session cookie to the sign-in page", "sends a browser whose session was idle 15 days to the sign-in page", "send a signed-in browser to the dashboard"); `scripts/check-hosts.sh` (`/` without a cookie redirects to `/hasi-saioa`)
- **B9.** Signing out ends the session, clears the session cookie and lands on the sign-in page; it's a POST, never a link. — _proved by:_ `src/accounts/infrastructure/web/__tests__/session-handlers.acceptance.test.ts` ("ends the session, clears its cookie and goes to the sign-in page", "refuses a sign-out with %s, and nothing changes"); `src/accounts/infrastructure/ui/__tests__/sign-out-form.test.tsx` ("signs out with a button that posts to /amaitu-saioa, never a link"); `scripts/check-hosts.sh` (`GET /amaitu-saioa` is 405, a `POST` with no `Origin` 403)
- **B10.** Every page and email error is in Basque, and the pages say nothing that tells whether an address has an account. Each page has a Basque `<title>`, and form errors are announced (`aria-live`) and tied to their field (`aria-describedby`). — _proved by:_ `src/accounts/infrastructure/ui/__tests__/request-form.test.tsx` ("says %s is not a valid address, in Basque, announced and tied to the field", "says the email couldn't be sent and asks to try later, announced"); `src/accounts/infrastructure/ui/__tests__/code-form.test.tsx` ("says the code failed, announced and tied to the field, and offers to ask again"); each page's `generateMetadata()` gives its Basque `<title>`
- **B11.** The code field accepts a pasted code with spaces or dashes, opens the numeric keyboard (`inputmode="numeric"`) and offers the code from the email (`autocomplete="one-time-code"`). — _proved by:_ `src/accounts/infrastructure/ui/__tests__/code-form.test.tsx` ("asks for the six-digit code with the numeric keyboard, offering the emailed one", "posts a code pasted with a space as it was pasted"); `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("takes a code pasted with spaces")
- **B12.** When the email can't be sent, the form says so in Basque and asks to try later. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("says the email couldn't be sent, and sets no cookie"); `src/accounts/infrastructure/ui/__tests__/request-form.test.tsx` ("says the email couldn't be sent and asks to try later, announced")
- **B13.** Signing in while signed in to another account ends the earlier session. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("ends the session of the account the browser was signed in to")
- **B14.** The deploy stops if a secret the Worker needs isn't set in production. — _proved by:_ `secrets.required` in [wrangler.jsonc](../../../wrangler.jsonc) (plan 02), which makes `wrangler deploy` fail while a listed secret is missing
- **B15.** Each action runs its command through `runCommand`, so it leaves one log line with its outcome; once the session is read, every line of the request carries the account's id. — _proved by:_ `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` ("logs one line with its outcome"), in both its `describe`s; `src/accounts/infrastructure/web/__tests__/session-handlers.acceptance.test.ts` ("logs one line with its outcome, carrying the account's id")

## Context

### Sources

- [brief.md](brief.md), [01-sign-in-core.plan.md](01-sign-in-core.plan.md) (the use cases), [02-sign-in-adapters.plan.md](02-sign-in-adapters.plan.md) (the stores and the email adapter).
- [0004](../../../docs/decisions/0004-dashboard-on-subdomain.md), [0008](../../../docs/decisions/0008-app-subdomain-same-app.md): host-only cookie, `Origin` check, `Cache-Control: private, no-store` on the app host.
- Next.js 16 guides in `node_modules/next/dist/docs/01-app/`: read the ones on Server Actions (forms, `cookies()`, their own `Origin` check and `serverActions.allowedOrigins`) and `redirect` before writing code.

### Key files

| Area              | Files                                                                                                                                                                                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard segment | [src/app/dashboard/page.tsx](../../../src/app/dashboard/page.tsx) (the placeholder), [src/app/dashboard/page.test.tsx](../../../src/app/dashboard/page.test.tsx), new `src/app/dashboard/layout.tsx` (signed-in part) and pages for the paths below            |
| Host routing      | [src/shared/routing/host-routing.ts](../../../src/shared/routing/host-routing.ts) (`appHostFor`, the rewrite to `/dashboard/:path`), [next.config.ts](../../../next.config.ts) (`dashboardContentSecurityPolicy`)                                              |
| UI                | [src/shared/ui/text-field.tsx](../../../src/shared/ui/text-field.tsx), [src/shared/ui/button.tsx](../../../src/shared/ui/button.tsx), [src/shared/ui/notice.tsx](../../../src/shared/ui/notice.tsx), [src/shared/ui/logo.tsx](../../../src/shared/ui/logo.tsx) |
| Wiring            | `src/accounts/infrastructure/ui/` (forms), `getCloudflareContext()` for `DB`, `EMAIL` and `CHALLENGE_SECRET`, passed to `registerAccounts`                                                                                                                     |
| Checks            | [scripts/check-hosts.sh](../../../scripts/check-hosts.sh) (`bun run check:hosts`), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md) (The dashboard's headers)                                                                                     |

### Contracts

- **Paths on the app host** (served from `src/app/dashboard/`): `/sortu-kontua` sign-up, `/hasi-saioa` sign-in, `/hasi-saioa/kodea` type the code, `/amaitu-saioa` sign out (POST only), `/` the dashboard. Confirmed by the user; sign-out moved from `/irten` to `/amaitu-saioa` on 2026-12-07, to match the "Amaitu saioa" button.
- **Cookies:** `__Host-kode_challenge` (the challenge id) and `__Host-kode_session` (the session secret, which the store keeps only hashed). The `__Host-` prefix makes the browser enforce `Secure`, path `/` and no `Domain`.
- **Requests:** forms post through Server Actions; each action checks `Origin` itself and reads the session itself, never trusting the layout's check. An action is a thin shell over a handler that takes a cookie jar and the request headers as plain interfaces (`cookies()` and `headers()` from `next/headers` don't run in Vitest), so the acceptance tests drive the handler with fakes; plans 06 and 07 follow the same pattern. Each shell runs its command through `runCommand` from `@/shared/observability`, and reading the session calls `setContextAccountId`.
- **Copy:** `dashboard_sign_up_…`, `dashboard_sign_in_…`, `dashboard_code_…`.
- **Test suites:** component tests for the forms; acceptance tests of the action handlers with the fakes; `check:hosts` (which already fails on any `Set-Cookie`) requests the new paths.
- **Deploy check:** `secrets.required` in `wrangler.jsonc` lists every secret the Worker needs, and `wrangler deploy` fails while one is missing (plan 02 added `CHALLENGE_SECRET`). Plan 04 adds `TURNSTILE_SECRET` there.

### Dependencies

- Plans 01, 02 and 02b (sign in with an emailed code only).
- **The artboards** for sign-up, sign-in and the code page, the `Kontua…` frames in the page-designs canvas (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>), approved by the owner on 2026-12-04.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                                                                                              | Source           | Affects    | Status                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------- | --------------------------------------------------------------------------------------------------------- |
| 1   | The paths above are proposals.                                                                                                                                                                                                                                                                                                                                                                                | Plan 01, risk 1  | Phase 1    | Resolved: confirmed by the user, with sign-up at `/sortu-kontua` instead of `/izena-eman`                 |
| 2   | `__Host-` cookies need `Secure`. Under `next dev` on `http://app.localhost`, check that the browser keeps them (localhost counts as a secure context in Chromium and Firefox); if not, drop the prefix in development only.                                                                                                                                                                                   | Planning         | Phase 1    | Resolved: check in a real browser under `next dev`; if it drops them, drop the prefix in development only |
| 3   | The link token travels in the query string, so it can reach the Worker's logs.                                                                                                                                                                                                                                                                                                                                | Planning         | —          | Resolved: no longer applies; plan 02b removed the link                                                    |
| 4   | The forms have no bot check or rate limit until plan 04. Until the Workers Paid plan, emails reach only verified addresses, so nobody else can use the forms to send email.                                                                                                                                                                                                                                   | Brief            | —          | Resolved                                                                                                  |
| 5   | `bun run preview` binds the local `send_email` simulator, which captures emails and delivers none, so the sign-offs' "with a verified address" can't reach a real inbox as written. Either set `"remote": true` on the `EMAIL` binding for local runs (real sends to verified addresses, needs `wrangler login`), or check the captured emails on `preview` and the real inbox on production after the merge. | Plan 02, phase 2 | Phase 1    | Resolved: check the captured emails on `preview`, then the real inbox on production after the merge       |
| 6   | Before the sign-offs, the owner verifies the destination addresses they test with in the Cloudflare dashboard: until the Workers Paid plan, Email Sending delivers to no other. They stay out of the repository ([DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), Sign-in emails).                                                                                                                               | Plan 02, phase 2 | Phase 1    | Resolved: the owner verifies them before the sign-off                                                     |
| 7   | The sign-up lead asks for a username, but the form has only the address: the username field comes later, prefilled when the visitor arrives from the home page's claim field and empty otherwise. The copy already mentions it, so it won't change.                                                                                                                                                           | User, phase 1    | Later plan | Deferred                                                                                                  |
| 8   | The end-to-end sign-up and sign-in on a real inbox are unchecked: an account made now would have no username. The `404` for `/hasi-saioa/kodea` under `next dev` came from Next.js rendering an action's `redirect()` on the server without the app host's rewrite, which also showed the site's home page after sign-in; phase 2 fixed both (docs/FOOTGUNS.md).                                              | User, phase 1    | Later plan | Deferred: check on production once sign-up asks for the username (risk 7), with a verified address        |

## Phase 1: Sign up and sign in with a code ✅

> Design: the `Kontua…` artboards (sign-up, sign-in, the code page and their error states) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the pages match the artboards, and a sign-up and a sign-in by code work end to end on `bun run preview` with a verified address.

**Description:** The sign-up, sign-in and code pages, their action handlers, the two cookies and the `Origin` check, wired to the plan 01 use cases and the plan 02 adapters.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B2, B3, B5, B7, B12, B13): the request and code action handlers, with the fake stores, email sender and cookie jar: request, send failure, right and wrong code, no challenge cookie, signed in as another account, a missing and a foreign `Origin`; each run leaves one outcome line (B15)
- [x] Component test (B1, B10, B12): the sign-up and sign-in forms, by role and label: the email field, the sent state, the Basque errors for an invalid or non-ASCII address and for a send failure, announced
- [x] Component test (B3, B11): the code page: 6 digits, a pasted `123 456`, its attributes, the error, ask again
- [x] Acceptance test (B4): the code page with no challenge cookie redirects to `/hasi-saioa`
- [x] Unit test (B7): the `Origin` check, against the app host under `next dev` and in production, and with no `Origin`
- [x] Integration check (B6): `bun run check:hosts` requests the new paths and still fails on any `Set-Cookie`

**To-do:**

- [x] Read the artboards and the Next.js Server Actions guide; settle the paths (risk 1)
- [x] The sign-up, sign-in and code pages under `src/app/dashboard/`, each with `generateMetadata()`; the forms in `src/accounts/infrastructure/ui/`; the `dashboard_…` copy, confirmed with the user
- [x] Build a diod container per request from `getCloudflareContext().env` with `registerAccounts` (plan 02), inside `runWithContext`, and get each use case from it ([0022](../../../docs/decisions/0022-command-query-classes-and-diod.md))
- [x] The action handlers and their thin Server Action shells; the cookies with `cookies()` from `next/headers` (risk 2)
- [x] The `Origin` check in one helper, called first by every handler
- [x] Add the new paths to [scripts/check-hosts.sh](../../../scripts/check-hosts.sh)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run preview`: sign up, read the email, type the code; sign in again the same way. Deferred to production by the user: risk 8.

## Phase 2: Keep the dashboard for signed-in people, and sign out ✅

> Sign-off: a signed-out visit and a sign-out behave as B8 and B9 on `bun run preview`.

**Description:** The signed-in layout reads the session (renewing it in D1 as plan 01 says; the cookie stays as set), sends signed-out visits to the sign-in page, and the placeholder page gets a sign-out button until the shell (plan 05) moves it into its menu.

**Outside-in TDD checklist:**

- [x] Acceptance test (B5, B8, B9, B15): the guard and the sign-out handler with the fakes, the account's id on the sign-out line: no cookie, a session idle 15 days, a valid one renewed in the store with the cookie untouched, signing out
- [x] Component test (B9): the sign-out button is a form that posts

**To-do:**

- [x] A route group for the signed-in pages under `src/app/dashboard/`, so the sign-in pages stay outside it, with a layout that reads `__Host-kode_session`, calls `currentSession` and `redirect`s to `/hasi-saioa` when there is none; it never sets a cookie (Server Components can't)
- [x] The sign-in pages send a signed-in visit to `/`
- [x] `/amaitu-saioa` (planned as `/irten`): a handler that checks `Origin`, calls `signOut` and clears the cookie
- [x] Close #11 in the commit that finishes this plan (`Closes #11`)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] `bun run check:hosts` passes.

## Next step

Plan complete. Still open from it: risk 8, the end-to-end check on production once sign-up asks for the username. Next on the board: plan 04 (bot protection) or plan 05 (dashboard shell).
