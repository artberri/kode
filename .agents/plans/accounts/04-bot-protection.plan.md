<!-- Board: ./board.md -->

# Plan: Bot protection and rate limits

**Issue:** #12 (epic #10)

## Goal

Keep bots and floods off the two forms that send email, as [0009](../../../docs/decisions/0009-cloudflare-email-sending.md) asks: Cloudflare Turnstile on sign-up and sign-in, and rate limits per IP and per address on requests and code guesses.

## Behaviour

- **B1.** A sign-up or sign-in request without a Turnstile token that Cloudflare accepts sends no email and shows a Basque error asking to try again. — _proved by:_ `src/accounts/application/__tests__/request-sign-up.acceptance.test.ts` and `request-sign-in.acceptance.test.ts` › "sends nothing with %s, whatever the account state, and asks to try again"; `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` › "%s: keeps what was typed, sends nothing and sets no cookie when the bot check fails"
- **B2.** The Turnstile script and frame load only on the sign-up and sign-in pages; every other page keeps its Content Security Policy as it is. — _proved by:_ `src/shared/routing/__tests__/host-routing.test.ts` › "give %s on the app host the bot check's policy, and the rest of the dashboard's headers", "keep the dashboard's policy on %s", "keep the site's policy on the site host's /hasi-saioa"; `scripts/check-hosts.sh` on the real Worker
- **B3.** More than 5 email requests a minute from one IP are refused; an IPv6 address counts by its /64 prefix, which one connection usually owns whole. — _proved by:_ `src/accounts/application/__tests__/request-limits.acceptance.test.ts` › "%s request, per IP" › "refuses the 6th request in a minute from one IP, sending nothing, and allows one a minute later", "counts the IPv6 addresses of one /64 together, and another /64 apart"; `src/accounts/domain/__tests__/ip-rate-key.test.ts`
- **B4.** More than 3 requests for one address in 15 minutes, or 10 in a day, are refused, whether or not the address has an account, and whichever form they came from. — _proved by:_ `src/accounts/application/__tests__/request-limits.acceptance.test.ts` › "%s request, per address" › "refuses the 4th request for one address in 15 minutes, from either form, and allows one after", "refuses the 11th request for one address in a day", "refuses the same way whether the address has an account or not, and sends nothing"; `src/accounts/infrastructure/__tests__/email-request-log.contract.test.ts`
- **B5.** More than 20 code guesses a minute from one IP are refused before the code is checked, and don't count against the challenge. — _proved by:_ `src/accounts/application/__tests__/complete-challenge-by-code.acceptance.test.ts` › "completeChallengeByCode, per IP" › "refuses the 21st code in a minute from one IP before checking it, and allows one a minute later", "counts the IPv6 addresses of one /64 together"
- **B6.** A refused request sends nothing, creates no challenge and shows the same Basque "too many attempts, try again later", which says nothing about the account. Its log line says why (`bot-check`, `rate-limit-ip`, `rate-limit-address`, `rate-limit-guesses`), never the IP or the address. — _proved by:_ `src/accounts/application/__tests__/request-limits.acceptance.test.ts` › "refuses the same way whether the address has an account or not", "refuses the same way whether the address has an account or not, and sends nothing", "logs why it refused, and not the IP", "logs why it refused, and not the address"; `complete-challenge-by-code.acceptance.test.ts` › "logs why it refused, and not the IP"; `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` › "%s: keeps what was typed, sends nothing and sets no cookie when the IP is over its limit"; `request-form.test.tsx` and `code-form.test.tsx` › "says there were too many attempts and to try later…"
- **B7.** Development and tests run without Cloudflare: Turnstile's test keys locally, a fake bot check and a fake rate limiter in tests. — _proved by:_ `.dev.vars.example` (Turnstile's test keys); `src/accounts/infrastructure/__testing__/fake-bot-check.ts`, which every accounts test uses; `src/accounts/infrastructure/__tests__/turnstile-bot-check.test.ts` (siteverify stubbed, no network)
- **B8.** "Ask again" on the code page goes back to the form, so it passes the bot check and the rate limits like a first request. — _proved by:_ `src/accounts/infrastructure/ui/__tests__/code-form.test.tsx` › "says the code failed, announced and tied to the field, and offers to ask again" (the link goes to `/hasi-saioa`); `src/accounts/infrastructure/web/__tests__/sign-in-handlers.acceptance.test.ts` › "%s: keeps what was typed, sends nothing and sets no cookie when the bot check fails" (every request from the form goes through the bot check)
- **B9.** The deploy stops if `TURNSTILE_SECRET` isn't set in production. — _proved by:_ `wrangler.jsonc` (`secrets.required`, which Wrangler enforces on deploy, as for `CHALLENGE_SECRET`)

## Context

### Sources

- [brief.md](brief.md) (Bot protection, Rate limits), [0001](../../../docs/decisions/0001-self-host-everything.md) (an exception needs its own record), [0009](../../../docs/decisions/0009-cloudflare-email-sending.md).
- Cloudflare's docs for Turnstile (client widget, server-side `siteverify`, test keys) and for the Workers rate-limiting binding (`ratelimits` in `wrangler.jsonc`, `limit` per `period` of 10 or 60 seconds, counted per Cloudflare location): read them before phase 1 and phase 2.

### Key files

| Area      | Files                                                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Use cases | `src/accounts/application/request-sign-up.ts`, `request-sign-in.ts`, `complete-challenge-by-code.ts` (plan 01)                                                                                                                             |
| Pages     | the sign-up and sign-in pages and actions (plan 03)                                                                                                                                                                                        |
| Headers   | [next.config.ts](../../../next.config.ts) (`dashboardContentSecurityPolicy`), [src/shared/routing/host-routing.ts](../../../src/shared/routing/host-routing.ts) (`headers`), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md) |
| Infra     | [infra/](../../../infra/) (OpenTofu), [wrangler.jsonc](../../../wrangler.jsonc), `cloudflare-env.d.ts`                                                                                                                                     |
| Decisions | [docs/decisions/README.md](../../../docs/decisions/README.md)                                                                                                                                                                              |

### Contracts

- **Ports** (`src/accounts/application/`, fakes in `infrastructure/`): `BotCheck` (`verify(token, ip)` → passed or not) and `RateLimiter` (`allow(key)` → true or false). The request use cases take the requester's IP (from `CF-Connecting-IP`) and the Turnstile token; the per-address limit counts recent requests per address in D1, how is risk 4.
- **Bindings and secrets:** two `ratelimits` bindings, each with its own `namespace_id` (a string unique in the account, such as `"1001"` and `"1002"`) and `simple: { limit, period: 60 }`: one for email requests (5 a minute) and one for code guesses (20 a minute), keyed by the IPv4 address or the IPv6 /64 prefix; the Turnstile site key (public) and `TURNSTILE_SECRET` (a Worker secret, in `.dev.vars.example`).
- **CSP:** the sign-up and sign-in pages allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`, citing the Turnstile decision record.
- **Decision record (Turnstile):** Turnstile as an exception to 0001, limited to those pages.

### Dependencies

- Plan 03: the pages and actions.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                                                        | Source           | Affects | Status                                                                                                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Whether the Turnstile widget belongs in `infra/`                                                                                                                                                                                                                                                                                                                        | Planning         | Phase 1 | Resolved: yes, `cloudflare_turnstile_widget` (provider 5.29.0, pinned in `infra/`), with its site key as a `tofu output`, per [0012](../../../docs/decisions/0012-opentofu-infrastructure.md)                             |
| 2   | Next.js's CSP headers are set per path in `host-routing.ts`; a stricter path rule must come after the general one to win. Check the order on `bun run preview`.                                                                                                                                                                                                         | Planning         | Phase 1 | Resolved: handled in phase 1, with a `host-routing.test.ts` case and the Verify check on `bun run preview`                                                                                                                |
| 4   | The per-address limit counted challenges, but an address now has at most one, since a new request deletes the earlier ones and a completed one is deleted ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)). It needs its own count, such as a small log of requests per address (a hash of it, and when), cleaned up by the jobs Worker. | Plan 01 revision | Phase 2 | Resolved: a log of requests in D1 (`email_requests`: an HMAC of the address under `CHALLENGE_SECRET`, and when), behind its own port with a fake and a contract test, which the jobs Worker clears of rows over a day old |
| 3   | The rate-limiting binding counts per Cloudflare location, so the per-IP limit is approximate. The per-address limit, counted in D1, is exact.                                                                                                                                                                                                                           | Planning         | Phase 2 | Resolved: accepted                                                                                                                                                                                                        |

## Phase 1: Check for bots with Turnstile ✅

> Sign-off: accept the Turnstile decision record, and see the widget pass on `bun run preview`.

**Description:** The exception record, the widget on both forms, server-side verification behind a port, and the CSP change on those pages only.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B7, B8): the request use cases with the fake `BotCheck` refusing and accepting, and "ask again" going through it
- [x] Unit test (B2): `host-routing.test.ts` gives the two pages the Turnstile policy and every other app page the current one
- [x] Component test (B1): the forms render the widget's container and post its token

**To-do:**

- [x] [`docs/decisions/0026-turnstile-bot-check.md`](../../../docs/decisions/0026-turnstile-bot-check.md): why Turnstile (Cloudflare already processes every request), why it can't be self-hosted, the two pages only; alternatives ALTCHA (self-hosted proof of work, weaker) and none (rate limits only); add it to the README
- [x] The widget in `infra/` (risk 1); `TURNSTILE_SECRET` set with `wrangler secret put` and listed in `secrets.required` in `wrangler.jsonc`; Turnstile's test keys in `.dev.vars.example` (the `secret put`, and copying the site key into `wrangler.jsonc`, are the owner's once CI has created the widget: `docs/DEPLOYMENT.md`)
- [x] `src/accounts/infrastructure/turnstile-bot-check.ts` (calls `siteverify`) and `fake-bot-check.ts`
- [x] The widget on the two forms, loading Cloudflare's script (unseen until Cloudflare asks for a click, `appearance: "interaction-only"`, as the owner chose after seeing the visible box; a post waits up to 30 s for the token)
- [x] The per-path CSP in `host-routing.ts` (risk 2); update [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md) with a row linking the Turnstile record

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run preview`, the response headers of `/hasi-saioa` allow Turnstile and those of `/` don't.

## Phase 2: Limit requests and guesses ✅

**Description:** The per-IP limits through the rate-limiting binding, the per-address limit counted in D1, and one refusal message.

**Outside-in TDD checklist:**

- [x] Acceptance test (B3, B4, B5, B6): the request and completion use cases with the fake `RateLimiter` and the fake clock: the 6th request in a minute, two IPv6 addresses in one /64 sharing a limit, the 4th in 15 minutes for one address across both forms, the 11th in a day, the 21st guess
- [x] Contract test: the per-address count (risk 4), fake and D1
- [x] Component test (B6): the forms show the refusal

**To-do:**

- [x] Two `ratelimits` bindings in [wrangler.jsonc](../../../wrangler.jsonc); `bun run cf-typegen` with no `.open-next/`
- [x] `src/accounts/infrastructure/cloudflare-rate-limiter.ts` and `in-memory-rate-limiter.ts` (the fake in `__testing__/`)
- [x] The per-address count (risk 4) behind a port, with its two adapters (`EmailRequestLog`, migration `0003_email_requests`)
- [x] The `dashboard_…` refusal copy, confirmed with the user: `dashboard_rate_limited`, "Saiakera gehiegi. Saiatu berriro geroago."

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Every refusal reads the same for an address with and without an account.

## Next step

Done: both phases are complete. Phase 2 ships on `feat/accounts-bot-protection-phase-2`; on `bun run dev` the 6th request and the 21st code from one IP were refused through the real bindings.
