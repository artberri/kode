<!-- Board: ./board.md -->

# Plan: Google Safe Browsing

**Issue:** #19 (epic #15)

## Goal

Refuse a destination that Google Safe Browsing lists as phishing, malware or unwanted software when a link is created or its destination changes. It adds KODE's first server-side third party, so it comes with a decision record, a secret the user provides and a privacy policy change.

## Behaviour

- **B1.** Creating a link, or changing its destination, checks the final destination (with its campaign) against Safe Browsing; a listed one is refused as `unsafe-destination`, nothing is stored and no redirect entry is written. — _proved by:_
- **B2.** The form shows the refusal under the destination in Basque, without saying which list matched. — _proved by:_
- **B3.** An edit checks whenever the final address changes, so a new campaign checks too; an edit of the title alone, pausing, resuming and deleting never check. — _proved by:_
- **B4.** When Safe Browsing can't be reached or answers an error, the link is saved anyway (fail open) and the log line says `reason: "check-unavailable"`; plan 09's re-check catches it later. — _proved by:_
- **B5.** The check sends only the destination's address to Google, never the account, the title or the code; the log never holds the address. — _proved by:_
- **B6.** Tests and `bun run dev` never call Google: a fake checker lists the addresses a test names, and development uses it unless a key is set. — _proved by:_
- **B7.** The deploy fails if `SAFE_BROWSING_API_KEY` isn't set in production. — _proved by:_ `wrangler.jsonc` `secrets.required`, which Wrangler enforces on deploy

## Context

### Sources

- [brief.md](brief.md); [MVP.md](../../../docs/MVP.md) (Abuse); [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md) (Safe Browsing → Web Risk if KODE becomes a business); [0001](../../../docs/decisions/0001-self-host-everything.md) (third parties need a record).
- Google's Safe Browsing docs: the Lookup API v4 (`threatMatches:find`, up to 500 URLs per request) and v5. Read both before phase 1.

### Key files

| Area                          | Files                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Use cases                     | `src/short-links/application/create-short-link.ts`, `edit-short-link.ts` (plan 03)                                             |
| A third-party adapter to copy | [src/accounts/infrastructure/turnstile-bot-check.ts](../../../src/accounts/infrastructure/turnstile-bot-check.ts) and its test |
| Config                        | [wrangler.jsonc](../../../wrangler.jsonc) (`secrets.required`), `.dev.vars.example`, `cloudflare-env.d.ts`                     |
| Privacy                       | [src/app/pribatutasuna/privacy.eu.mdx](../../../src/app/pribatutasuna/privacy.eu.mdx)                                          |

### Contracts

- **Port** `DestinationChecker` (`src/short-links/application/`): `check(destinations: readonly string[]): Promise<{ status: "checked"; unsafe: ReadonlySet<string> } | { status: "unavailable" }>`, a list so plan 09 can batch.
- **Adapters:** `SafeBrowsingDestinationChecker` (`fetch` to Google, key from `SAFE_BROWSING_API_KEY`), `InMemoryDestinationChecker` in `__testing__/`; a contract test for both, its real half stubbing `fetch`.
- **`short_links.checked_at`** (nullable), set when a check answered; plan 09 reads it.
- **Decision record** (`docs/decisions/<next number>-safe-browsing.md`): Google Safe Browsing as a server-side third party, what is sent, fail open, the non-commercial terms and the move to Web Risk.

### Dependencies

- Plan 03 (use cases), plan 06 (the form shows the error).

## Open questions and risks

| #   | Question or risk                                                  | Source        | Affects | Status                                                                                                                   |
| --- | ----------------------------------------------------------------- | ------------- | ------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1   | v4 or v5, and the default quota.                                  | Planning      | Phase 1 | Open: phase 1 reads both docs and Google's console with the user, and the record says which and why                      |
| 2   | Fail open lets a listed destination through while Google is down. | Planning      | Phase 1 | Resolved: accepted; the re-check (plan 09) catches it within a week, and `checked_at` stays empty so it is first in line |
| 3   | The free API is for non-commercial use.                           | FOLLOW_UPS.md | Phase 1 | Resolved: the record notes it; Web Risk stays in FOLLOW_UPS.md                                                           |
| 4   | The user creates the Google Cloud key and adds the secret.        | Planning      | Phase 1 | Resolved: the phase stops for it before the deploy                                                                       |

## Phase 1: Check destinations with Google Safe Browsing

**Description:** The port, its two adapters, the check in create and edit, the error in the form, the record and the privacy policy.

**Outside-in TDD checklist:**

- [ ] Acceptance test (B1, B3, B4, B5): `CreateShortLink` and `EditShortLink` with `InMemoryDestinationChecker`: listed, clean, unavailable; the log lines
- [ ] Contract test (B6): `destination-checker.contract.test.ts`, fake and real with `fetch` stubbed (request body, a match, no match, HTTP error, timeout)
- [ ] Component test (B2): the form shows "unsafe destination" under its field

**To-do:**

- [ ] `DestinationChecker`, both adapters, registration (fake when no key in development)
- [ ] `checked_at` column: schema, migration, queries
- [ ] `SAFE_BROWSING_API_KEY` in `secrets.required` and `.dev.vars.example`; `bun run cf-typegen`
- [ ] The decision record (Proposed) and its README line; ask the user to create the key and set the secret
- [ ] Privacy policy: destinations are sent to Google Safe Browsing to check them, nothing else; Google as a processor; [SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md) needs no change (server-side only)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] After the deploy, by hand: Google's test address (`http://malware.testing.google.test/testing/malware/`) is refused on create.

## Next step

Phase 1: settle v4 or v5 and the quota, then the checker. Run `/execute-plan .agents/plans/short-links`.
