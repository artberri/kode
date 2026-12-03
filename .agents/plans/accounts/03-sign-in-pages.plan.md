<!-- Board: ./board.md -->

# Plan: Sign-in pages

**Issue:** #11 (epic #10)

## Goal

Put sign-up and sign-in on `app.kode.eus`: the forms, the page to type the code, the page the email link opens, the cookies, and a dashboard that only signed-in people reach and can sign out of. With this plan, #11 is done.

## Behaviour

- **B1.** The sign-up and sign-in pages each take an email address and, whatever the account state, show the same "check your email" state, which leads to the page for typing the code. — _proved by:_
- **B2.** Asking sets a challenge cookie holding the challenge id: `HttpOnly`, `Secure`, `SameSite=Lax`, host-only on the app host, path `/`, lasting as long as the challenge. — _proved by:_
- **B3.** The right code typed in the browser that asked signs in and lands on the dashboard; a wrong, expired or used code, or one typed without the challenge cookie, shows the same error, and the page offers to ask again. — _proved by:_
- **B4.** Opening the email link shows a confirm page with a "Hasi saioa" button and doesn't sign in or use up the challenge by itself; pressing the button signs in. An invalid link shows an error and a way to ask again. — _proved by:_
- **B5.** Signing in sets the session cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, host-only on the app host, path `/`, expiring at the session's 90-day cap) and clears the challenge cookie. The cookie never changes after sign-in: the 14-day idle limit is enforced on the server, and a session expired there counts as signed out. — _proved by:_
- **B6.** No cookie is ever set on `kode.eus`: the site's pages answer with no `Set-Cookie`. — _proved by:_
- **B7.** Every state-changing request on the app host whose `Origin` is missing or isn't the app host is refused, and nothing changes. (Next.js refuses a foreign `Origin` but lets a missing one through.) — _proved by:_
- **B8.** A signed-out visit to any dashboard page goes to the sign-in page; a signed-in visit to the sign-up or sign-in page goes to the dashboard. — _proved by:_
- **B9.** Signing out ends the session, clears the session cookie and lands on the sign-in page; it's a POST, never a link. — _proved by:_
- **B10.** Every page and email error is in Basque, and the pages say nothing that tells whether an address has an account. Each page has a Basque `<title>`, and form errors are announced (`aria-live`) and tied to their field (`aria-describedby`). — _proved by:_
- **B11.** The code field accepts a pasted code with spaces or dashes, opens the numeric keyboard (`inputmode="numeric"`) and offers the code from the email (`autocomplete="one-time-code"`). — _proved by:_
- **B12.** When the email can't be sent, the form says so in Basque and asks to try later. — _proved by:_
- **B13.** Signing in while signed in to another account ends the earlier session. — _proved by:_
- **B14.** The deploy stops if a secret the Worker needs isn't set in production. — _proved by:_
- **B15.** Each action runs its command through `runCommand`, so it leaves one log line with its outcome; once the session is read, every line of the request carries the account's id. — _proved by:_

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

- **Paths on the app host** (served from `src/app/dashboard/`): `/izena-eman` sign-up, `/hasi-saioa` sign-in, `/hasi-saioa/kodea` type the code, `/hasi-saioa/egiaztatu?token=…` confirm the link, `/irten` sign out (POST only), `/` the dashboard. Confirmed by the user.
- **Cookies:** `__Host-kode_challenge` (the challenge id) and `__Host-kode_session` (the session secret, which the store keeps only hashed). The `__Host-` prefix makes the browser enforce `Secure`, path `/` and no `Domain`.
- **Requests:** forms post through Server Actions; each action checks `Origin` itself and reads the session itself, never trusting the layout's check. An action is a thin shell over a handler that takes a cookie jar and the request headers as plain interfaces (`cookies()` and `headers()` from `next/headers` don't run in Vitest), so the acceptance tests drive the handler with fakes; plans 06 and 07 follow the same pattern. Each shell runs its command through `runCommand` from `@/shared/observability`, and reading the session calls `setContextAccountId`.
- **Copy:** `dashboard_sign_up_…`, `dashboard_sign_in_…`, `dashboard_code_…`, `dashboard_confirm_…`.
- **Test suites:** component tests for the forms; acceptance tests of the action handlers with the fakes; `check:hosts` (which already fails on any `Set-Cookie`) requests the new paths.
- **Deploy check:** `scripts/check-secrets.mts`, run by the deploy job before deploying, lists each Worker's secrets by name (`wrangler secret list`, never their values) and stops when one the code needs is missing. Plan 04 adds `TURNSTILE_SECRET`.

### Dependencies

- Plans 01 and 02.
- **The user's artboards** for sign-up, sign-in, code and confirm, in the page-designs canvas (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>): phase 1 waits for them.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                                                                                              | Source           | Affects          | Status                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The paths above are proposals.                                                                                                                                                                                                                                                                                                                                                                                | Plan 01, risk 1  | Phase 1          | Open                                                                                                                                     |
| 2   | `__Host-` cookies need `Secure`. Under `next dev` on `http://app.localhost`, check that the browser keeps them (localhost counts as a secure context in Chromium and Firefox); if not, drop the prefix in development only.                                                                                                                                                                                   | Planning         | Phase 1          | Open                                                                                                                                     |
| 3   | The link token travels in the query string, so it can reach the Worker's logs.                                                                                                                                                                                                                                                                                                                                | Planning         | Phase 2          | Resolved: accepted; it is single-use, lives 15 minutes and dies on first use, and a fragment would make the confirm page need JavaScript |
| 4   | The forms have no bot check or rate limit until plan 04. Until the Workers Paid plan, emails reach only verified addresses, so nobody else can use the forms to send email.                                                                                                                                                                                                                                   | Brief            | —                | Resolved                                                                                                                                 |
| 5   | `bun run preview` binds the local `send_email` simulator, which captures emails and delivers none, so the sign-offs' "with a verified address" can't reach a real inbox as written. Either set `"remote": true` on the `EMAIL` binding for local runs (real sends to verified addresses, needs `wrangler login`), or check the captured emails on `preview` and the real inbox on production after the merge. | Plan 02, phase 2 | Phase 1, Phase 2 | Open                                                                                                                                     |
| 6   | Before the sign-offs, the owner verifies the destination addresses they test with in the Cloudflare dashboard: until the Workers Paid plan, Email Sending delivers to no other. They stay out of the repository ([DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), Sign-in emails).                                                                                                                               | Plan 02, phase 2 | Phase 1, Phase 2 | Open                                                                                                                                     |

## Phase 1: Sign up and sign in with a code

> Design: the sign-up, sign-in and code artboards (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the pages match the artboards, and a sign-up and a sign-in by code work end to end on `bun run preview` with a verified address.

**Description:** The sign-up, sign-in and code pages, their action handlers, the two cookies, the `Origin` check and the secrets check, wired to the plan 01 use cases and the plan 02 adapters.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B2, B3, B5, B7, B12, B13): the request and code action handlers, with the fake stores, email sender and cookie jar: request, send failure, right and wrong code, no challenge cookie, signed in as another account, a missing and a foreign `Origin`; each run leaves one outcome line (B15)
- [ ] Component test (B1, B10, B12): the sign-up and sign-in forms, by role and label: the email field, the sent state, the Basque errors for an invalid or non-ASCII address and for a send failure, announced
- [ ] Component test (B3, B11): the code page: 6 digits, a pasted `123 456`, its attributes, the error, ask again
- [ ] Unit test (B7): the `Origin` check, against the app host under `next dev` and in production, and with no `Origin`
- [ ] Integration check (B6): `bun run check:hosts` requests the new paths and still fails on any `Set-Cookie`
- [ ] Unit test (B14): `scripts/check-secrets.test.ts`, a missing secret stops it and the values are never read

**To-do:**

- [ ] Read the artboards and the Next.js Server Actions guide; settle the paths (risk 1)
- [ ] The sign-up, sign-in and code pages under `src/app/dashboard/`, each with `generateMetadata()`; the forms in `src/accounts/infrastructure/ui/`; the `dashboard_…` copy, confirmed with the user
- [ ] Build a diod container per request from `getCloudflareContext().env` with `registerAccounts` (plan 02), inside `runWithContext`, and get each use case from it ([0022](../../../docs/decisions/0022-command-query-classes-and-diod.md))
- [ ] The action handlers and their thin Server Action shells; the cookies with `cookies()` from `next/headers` (risk 2)
- [ ] The `Origin` check in one helper, called first by every handler
- [ ] `scripts/check-secrets.mts` and its step in [.github/workflows/ci.yml](../../../.github/workflows/ci.yml), before the deploy
- [ ] Add the new paths to [scripts/check-hosts.sh](../../../scripts/check-hosts.sh)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] On `bun run preview`: sign up, read the email, type the code; sign in again the same way.

## Phase 2: Confirm the email link

> Design: the confirm artboard (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: a sign-in through the link, opened in another browser, on `bun run preview`.

**Description:** The page the email link opens: it shows a button and signs in only when the button posts, so email scanners that open links can't use the token up.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B4, B5, B7, B13): the confirm action handler with the fakes: the link opened (nothing used), the button pressed, an invalid, expired or used link, a missing `Origin`
- [ ] Component test (B4, B10): the confirm page: the button, the invalid-link state and its way to ask again

**To-do:**

- [ ] `/hasi-saioa/egiaztatu` under `src/app/dashboard/`, with `generateMetadata()`; the GET only renders, the button posts the token
- [ ] Its action handler and shell, and its `dashboard_confirm_…` copy, confirmed with the user
- [ ] Add the path to [scripts/check-hosts.sh](../../../scripts/check-hosts.sh)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 3: Keep the dashboard for signed-in people, and sign out

> Sign-off: a signed-out visit and a sign-out behave as B8 and B9 on `bun run preview`.

**Description:** The signed-in layout reads the session (renewing it in D1 as plan 01 says; the cookie stays as set), sends signed-out visits to the sign-in page, and the placeholder page gets a sign-out button until the shell (plan 05) moves it into its menu.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B5, B8, B9, B15): the guard and the sign-out handler with the fakes, the account's id on the sign-out line: no cookie, a session idle 15 days, a valid one renewed in the store with the cookie untouched, signing out
- [ ] Component test (B9): the sign-out button is a form that posts

**To-do:**

- [ ] A route group for the signed-in pages under `src/app/dashboard/`, so the sign-in pages stay outside it, with a layout that reads `__Host-kode_session`, calls `currentSession` and `redirect`s to `/hasi-saioa` when there is none; it never sets a cookie (Server Components can't)
- [ ] The sign-in pages send a signed-in visit to `/`
- [ ] `/irten`: a handler that checks `Origin`, calls `signOut` and clears the cookie
- [ ] Close #11 in the commit that finishes this plan (`Closes #11`)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] `bun run check:hosts` passes.

## Next step

Phase 1, once the artboards exist: the sign-up, sign-in and code pages. Run `/execute-plan .agents/plans/accounts`.
