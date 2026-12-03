<!-- Board: ./board.md -->

# Plan: Sign-in core

**Issue:** #11 (epic #10)

## Goal

Set up how KODE logs (one line per command, no personal data, the account's id on every signed-in line), settle how accounts sign in, in a decision record, and build the accounts slice's use cases for asking to sign up or sign in, completing it with a link or a code, and reading and ending a session, proved with in-memory fakes. Plans 02 and 03 plug in D1, Cloudflare Email Sending and the pages.

## Behaviour

- **B1.** Asking to sign up with an address that has no account sends that address a sign-up email holding a link and a 6-digit code, and answers "sent". — _proved by:_ `src/accounts/application/request-sign-up.acceptance.test.ts` › "sends an address with no account a sign-up email with a link and a 6-digit code"
- **B2.** Asking to sign up with an address that already has an account sends a sign-in email instead, saying the account exists, and answers the same "sent". — _proved by:_ `src/accounts/application/request-sign-up.acceptance.test.ts` › "sends an address that has an account a sign-in email instead, with the same answer"
- **B3.** Asking to sign in with an address that has an account sends a sign-in email with a link and a code; with an address that has none, it sends an email saying there is no account, with a link to sign up and no code, and answers the same "sent". — _proved by:_ `src/accounts/application/request-sign-in.acceptance.test.ts` › "sends an address that has an account a sign-in email with a link and a 6-digit code", "tells an address with no account so, with a link to sign up and no code", "answers the same sent, with a challenge id, for every account state"
- **B4.** Every email says that whoever didn't ask for it can ignore it, and the code never appears in the subject. — _proved by:_ `src/accounts/application/email-sender.ts` (the use cases hand the sender a kind and its values, never copy or a subject); the email's text: plan 02 (B6, B8)
- **B5.** Addresses are trimmed and lowercased before anything else; an address that isn't one, or that holds a character outside ASCII, is refused before any email is sent. — _proved by:_ `src/accounts/domain/email-address.test.ts`; `src/accounts/application/request-sign-up.acceptance.test.ts` and `src/accounts/application/request-sign-in.acceptance.test.ts` › "trims and lowercases the address before anything else", "refuses %j before any email is sent"
- **B6.** A new request for an address voids every earlier challenge for that address. — _proved by:_ `src/accounts/application/request-sign-up.acceptance.test.ts` › "voids every earlier challenge for the address with a new request"; `src/accounts/application/request-sign-in.acceptance.test.ts` › the same, and "voids them too when the address no longer has an account"
- **B7.** The link completes the challenge from any browser; the code completes it only together with the challenge id the requesting browser holds. — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "signs in to the account the address has, from any browser"; `src/accounts/application/complete-challenge-by-code.acceptance.test.ts` › "signs up with the code in the browser that asked, and starts a session", "fails in a browser that holds no challenge id, or another one"
- **B8.** A challenge expires 15 minutes after it was made, and completing it by link or by code uses it up: neither works again. — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "fails once the challenge is 15 minutes old", "works a moment before the challenge expires", "uses the challenge up, so its link works only once"; `src/accounts/application/complete-challenge-by-code.acceptance.test.ts` › "fails once the challenge is 15 minutes old", "uses the challenge up, so neither its code nor its link works again", "fails the code once the link has been used"
- **B9.** Every typed code counts against its challenge, before it is compared, even when codes arrive at the same instant; after 5 codes the challenge is dead, and even the right code or the link fails. — _proved by:_ `src/accounts/application/complete-challenge-by-code.acceptance.test.ts` › "still takes the right code after 4 wrong ones", "kills the challenge after 5 wrong codes, so even the right code or the link fails", "compares no more than 5 codes, however many arrive at the same time"
- **B10.** Completing a sign-up challenge creates the account; completing a sign-in challenge for an address whose account has since been deleted fails. Completing a sign-up challenge for an address that got an account in the meantime signs into that account; when two complete at the same instant, one of them fails and asking again works ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)). — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "creates the account on sign-up and starts a session for it", "fails a sign-in once the address's account has been deleted", "signs in to the account an address got after it asked to sign up", "fails one of two sign-ups for one address that finish at the same instant, and asking again works"
- **B11.** Completing a challenge starts a new session with a fresh, unguessable id; nothing about the challenge or an earlier session is reused. — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "starts each session under a fresh id, which the store holds only as a hash"
- **B12.** Neither the link token, the code nor the session id is stored as given: the store holds only their hash (the code's an HMAC under a secret), so reading the store doesn't let anyone sign in. — _proved by:_ `src/accounts/application/request-sign-up.acceptance.test.ts` › "stores only the token's hash and the code's HMAC, never the token or the code"; `src/accounts/application/request-sign-in.acceptance.test.ts` › "stores only the token's hash and the code's HMAC"; `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "starts each session under a fresh id, which the store holds only as a hash"
- **B13.** A session lasts 14 days from its last use and is renewed when used, at most once a day, and never lasts more than 90 days after sign-in. — _proved by:_ `src/accounts/domain/session.test.ts` › "is expired from the instant it expires", "stays as it is when renewed less than a day after its last use", "lasts 14 days from its last use once renewed a day or more after it", "never lasts past 90 days after sign-in, however recently renewed"; `src/accounts/application/current-session.acceptance.test.ts` › "still works 13 days after the session's last use", "gives no account 14 days after the session's last use", "lasts 14 days from each use, renewing at most once a day", "works 89 days after sign-in when used every 13 days, and never past 90"
- **B14.** An expired or unknown session id gives no account. — _proved by:_ `src/accounts/application/current-session.acceptance.test.ts` › "gives no account for a session id it doesn't know", "gives no account 14 days after the session's last use", "gives no account once the account is gone"
- **B15.** Signing out ends that session only; the account's other sessions keep working. — _proved by:_ `src/accounts/application/sign-out.acceptance.test.ts` › "ends that session only, so the account's other sessions keep working"
- **B16.** A session knows when it signed in, so later plans can tell a sign-in within the last 10 minutes. — _proved by:_ `src/accounts/application/current-session.acceptance.test.ts` › "gives the account's id and address, and when the session signed in"
- **B17.** When the email can't be sent, the request answers "send failed", whatever the account state, so the answer still says nothing about the account. — _proved by:_ `src/accounts/application/request-sign-up.acceptance.test.ts` and `src/accounts/application/request-sign-in.acceptance.test.ts` › "answers send-failed when the email can't be sent, whatever the account state"
- **B18.** A code typed with spaces or dashes (`123 456`, `123-456`) counts as its digits. — _proved by:_ `src/accounts/application/complete-challenge-by-code.acceptance.test.ts` › "reads a code typed with %s as its digits"; `src/accounts/domain/challenge-code.test.ts` › "reads %j as its digits"
- **B19.** Completing a challenge in a browser already signed in ends that browser's earlier session first, whichever account it belonged to. — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "ends the browser's earlier session first, whichever account it belonged to"
- **B20.** Every command leaves exactly one log line with its name, its outcome and how long it took; queries leave none, except a session found expired. — _proved by:_ `src/shared/observability/application/run-command.test.ts` › "logs one line with the command's name, its outcome and how long it took"; `src/accounts/application/current-session.acceptance.test.ts` › "logs a session it finds expired, and nothing for a valid one"
- **B21.** A command that throws is logged with the outcome `error`, and the exception still reaches its caller. — _proved by:_ `src/shared/observability/application/run-command.test.ts` › "logs a command that throws as an error, with the error's kind only, and rethrows it"
- **B22.** Every log line written while a signed-in request runs carries the account's id; lines from signed-out requests and jobs carry none. — _proved by:_ `src/shared/observability/application/request-context.test.ts` › "gives the lines inside a signed-in context the account's id", "gives lines outside any context, and in a signed-out one, no account id", "never mixes two contexts running at once"; `src/shared/observability/infrastructure/console-logger.test.ts` › "adds the account's id from the request context"
- **B23.** No log line holds an email address, an IP, a link token, a code or a session id. — _proved by:_ `src/shared/observability/domain/log-entry.test.ts` › "knows only the closed list of fields, so personal data has nowhere to go"; `src/accounts/application/request-sign-up.acceptance.test.ts` › "logs one line for the command, and no address, token or code"; `src/accounts/application/request-sign-in.acceptance.test.ts` › "logs the command and the provider's error code, and no address, token or code"
- **B24.** A failed challenge is logged with why it failed (`expired`, `dead`, `wrong-code`, `no-challenge`; a completed challenge is deleted, so using it again is `no-challenge`), though the caller only sees `failed`. — _proved by:_ `src/accounts/application/complete-challenge-by-link.acceptance.test.ts` › "logs why it failed, and no address, token or session id"; `src/accounts/application/complete-challenge-by-code.acceptance.test.ts` › "logs why each attempt failed, and no address, code or session id"

## Context

### Sources

- [brief.md](brief.md): every decision listed there.
- [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Auth, Data, open decision 7) and [0009](../../../docs/decisions/0009-cloudflare-email-sending.md): the email port in the accounts slice, with a fake.
- [0011](../../../docs/decisions/0011-drizzle-d1.md): the table conventions plan 02 follows.

### Key files

| Area                                     | Files                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New slice                                | `src/accounts/domain/`, `src/accounts/application/`, `src/accounts/infrastructure/` (fakes)                                                                                                                                                                                                                                   |
| Layer rules                              | [.oxlintrc.json](../../../.oxlintrc.json) (`no-restricted-imports` overrides match `src/*/domain/**` and the like, so they cover `src/accounts/` as it is)                                                                                                                                                                    |
| Conventions                              | [AGENTS.md](../../../AGENTS.md) (Architecture: one use case per file, shared steps in a helper or application service)                                                                                                                                                                                                        |
| An existing slice to copy the shape from | [src/qr-code/application/export-qr-code.ts](../../../src/qr-code/application/export-qr-code.ts), [src/qr-code/application/file-saver.ts](../../../src/qr-code/application/file-saver.ts) (a port), [src/qr-code/infrastructure/in-memory-file-saver.ts](../../../src/qr-code/infrastructure/in-memory-file-saver.ts) (a fake) |
| Docs                                     | [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/GLOSSARY.md](../../../docs/GLOSSARY.md), [docs/decisions/README.md](../../../docs/decisions/README.md)                                                                                                                                                           |
| Logging                                  | `wrangler.jsonc` (`observability.enabled`, Workers Logs), `nodejs_compat` (for `AsyncLocalStorage`), the `no-console` rule in [.oxlintrc.json](../../../.oxlintrc.json)                                                                                                                                                       |

### Terms

- **Account** (new): a person's place in KODE, known by one email address, which owns everything they make. Code: `Account`, table `accounts`. Basque: _Kontua_. Glossary: `docs/GLOSSARY.md`. Phase 3 (`## Planned terms` in phase 2).
- **Session** (new): one browser signed in to one account, from sign-in until it expires or signs out; 14 days from its last use, 90 at most. Code: `Session`, table `sessions`. Basque: _Saioa_. Glossary: `docs/GLOSSARY.md`. Phase 4 (`## Planned terms` in phase 2).
- **Email challenge** (new): a link and a 6-digit code sent to an address to prove who owns it, valid 15 minutes and used once. Its purposes are `sign-up`, `sign-in`, `reauthentication` and `email-change`; this plan builds the first two. Code: `EmailChallenge`, table `email_challenges`. Basque: none (the copy calls the code _egiaztapen-kodea_). Glossary: `docs/GLOSSARY.md`. Phase 3 (`## Planned terms` in phase 2).

### Contracts

- **Use cases** (`src/accounts/application/`, one file each): `requestSignUp(email)` (`request-sign-up.ts`) and `requestSignIn(email)` (`request-sign-in.ts`) answer `{ status: "sent", challengeId }`, `{ status: "send-failed" }` or `{ status: "invalid-email" }`, the same for every account state; `completeChallengeByLink(token, currentSessionId?)` (`complete-challenge-by-link.ts`) and `completeChallengeByCode(challengeId, code, currentSessionId?)` (`complete-challenge-by-code.ts`) answer `{ status: "signed-in", sessionId, accountId }` or `{ status: "failed" }` (one failure for wrong, expired, missing and dead, so the page reveals nothing); `currentSession(sessionId)` (`current-session.ts`) answers its own result type (the account's id and email, and when the session signed in) or nothing, renewing as B13 says; `signOut(sessionId)` (`sign-out.ts`). The steps they share (make and send a challenge, finish one and start a session) are helpers in `application/`, such as `send-challenge.ts` and `start-session.ts`. Every use case returns its own result type, never a domain object ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)).
- **Ports** (`src/accounts/application/`, each with an in-memory fake in `src/accounts/infrastructure/`): one repository per aggregate, each extending `Repository<Aggregate>` from `@/shared/persistence`, whose `save` answers `SaveResult` (`saved` or `conflict`): `AccountRepository` (`save`, `findById`, `findByEmail`; a `conflict` is another account holding the address), `EmailChallengeRepository` (`save`, `findById`, `findByTokenHash`, `deleteByEmail`, `delete`, and `countGuess`, an atomic increment that gives the new count, so codes typed at the same instant can't all be compared) and `SessionRepository` (`save`, `findByIdHash`, `delete`), which take no domain decision (phases 1 to 3 built stores instead; phase 3b moves them), `EmailSender` (takes a message kind and its values, never copy: `{ kind: "sign-up" | "sign-in" | "sign-in-existing" | "no-account", to, link?, code? }`; the adapter in plan 02 renders the Basque text), `Clock`, and `SecretHasher` (hash a token, HMAC a code). Randomness comes from `crypto.getRandomValues`, available in Node and `workerd`; a `RandomSource` port only if a test needs fixed values.
- **Email challenge aggregate** (an immutable class, [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)): id (UUIDv7), purpose, email, account id (nullable: none for sign-up), token hash, code HMAC, guesses (every typed code, counted atomically before it is compared), expires at. Completing it deletes it. The challenge id is what the browser's cookie will hold (plan 03).
- **Session aggregate** (an immutable class): id (UUIDv7, the row), id hash (what the cookie's secret hashes to), account id, signed in at, last used at, expires at.
- **Decision record 0018:** the accounts slice and how sign-in works (phase 2).
- **Decision record 0017:** how KODE logs (phase 1).
- **Logging** (`src/shared/observability/`, phase 1): `log(entry)` writes one JSON line through `console` (the only `console` call, its lint exception with a reason), and its `entry` is a closed type: `event`, `outcome`, `durationMs`, `accountId`, `reason`, `code`, `count`. There is no free-form field, so an email, IP, token, code or session id has nowhere to go. A request context on `AsyncLocalStorage` (`node:async_hooks`, available on `workerd` through `nodejs_compat`) holds the signed-in account's id: `runWithContext(fn)`, `setContextAccountId(id)`; `log` adds the id to every line. `runCommand(name, fn)` runs a command inside a context, logs `{ event: name, outcome: result.status, durationMs }`, and on an exception logs `outcome: "error"` and rethrows. Event names are `<slice>.<command_in_snake_case>`, such as `accounts.request_sign_in`.
- **Logger port** (`Logger` from `@/shared/observability`, [0019](../../../docs/decisions/0019-layered-shared-modules.md); built in the slice in phase 3, then moved): for what a status can't carry (why a challenge failed, the provider's error code, a session found expired), and the command's own line through `runCommand`. `ConsoleLogger` (`@/shared/observability/infrastructure/console-logger`) writes to Workers Logs; `InMemoryLogger` (`…/infrastructure/in-memory-logger`) records entries.

### Dependencies

None. Plan 02 needs this plan's ports and fakes.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                | Source           | Affects               | Status                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Paths on the app host: `/izena-eman` (sign up), `/hasi-saioa` (sign in), `/hasi-saioa/kodea` (code), `/hasi-saioa/egiaztatu` (link confirm), `/irten` (sign out). The link format is built in plan 02 and the pages in plan 03. | Planning         | Phase 1, plans 02, 03 | Resolved: confirmed by the user (sign-in under `/hasi-saioa`, not `/sartu`)                                                                            |
| 2   | The username at sign-up and its 6-month hold after deletion                                                                                                                                                                     | Brief            | —                     | Deferred: #28 builds usernames                                                                                                                         |
| 3   | Accepting the terms at sign-up                                                                                                                                                                                                  | Brief            | —                     | Deferred: #45 builds the legal pages                                                                                                                   |
| 4   | Disabling an account from the admin view: a status column on `accounts` and a check in `currentSession`                                                                                                                         | MVP (Operations) | —                     | Deferred: the operations epic adds it, as an additive migration                                                                                        |
| 5   | Used and expired challenges and sessions pile up in D1                                                                                                                                                                          | Audit            | —                     | Resolved: a daily job deletes them (plan 02, phase 3)                                                                                                  |
| 6   | Whether `AsyncLocalStorage` keeps its context across `await`s on `workerd` as on Node. Check on `bun run preview`; if not, pass the context explicitly from `runCommand`.                                                       | Planning         | Phase 1               | Resolved: it does; on `bun run preview` a line logged after a timer, a digest and a fetch kept the id                                                  |
| 7   | Alerts on errors                                                                                                                                                                                                                | Planning         | —                     | Deferred: #50 decides them; logging comes first                                                                                                        |
| 8   | Two sign-ups for one address completed at the same instant                                                                                                                                                                      | Architecture     | Phase 4               | Resolved: one fails and asking again works; a unique `email` guards it ([0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)) |

## Phase 1: Log what happens ✅

> Sign-off: accept decision record 0017.

**Description:** The logging every later phase uses: a decision record, a shared logger whose entries can't hold personal data, a request context that adds the account's id, and `runCommand`. It comes first so each command logs from the phase that builds it.

**Outside-in TDD checklist:**

- [x] Unit test (B20, B21): `src/shared/observability/application/run-command.test.ts`: one line per run with name, outcome and duration (a fixed clock), an exception logged as `error` and rethrown
- [x] Unit test (B22): `src/shared/observability/application/request-context.test.ts`: a line inside a context with an account id carries it, one outside carries none, two contexts running at once never mix
- [x] Unit test (B23): `src/shared/observability/domain/log-entry.test.ts`: one JSON line per entry with only the closed fields (the type keeps the rest out; a test pins the field list)

**To-do:**

- [x] `docs/decisions/0017-logging.md` (Status: Proposed until the user accepts): Workers Logs as the store; one line per command with its outcome and duration, none for queries; event names `<slice>.<command>`; the account's id on signed-in lines (a pseudonym: fine, and gone when Workers Logs expire them; the privacy page, #45, mentions it); never an email, IP, token, code or session id; alerts left to #50. Alternatives: logging per step, a hosted error tracker, a free-form logger. Add it to the README
- [x] `src/shared/observability/`: `log.ts`, `request-context.ts`, `run-command.ts`, and an `index.ts`
- [x] Note in [AGENTS.md](../../../AGENTS.md) (Architecture): commands run through `runCommand`, and the rule against personal data in logs

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On `bun run preview`, a test line logged inside a context shows the context across an `await` (risk 6).

## Phase 2: Record how accounts sign in ✅

> Sign-off: accept decision record 0018.

**Description:** Writes the decisions taken while planning into a decision record, so plans 02 to 07 build on settled ground, and updates the docs that still say `users`.

**To-do:**

- [x] Write `docs/decisions/0018-accounts-and-sign-in.md` (Status: Proposed until the user accepts): the `src/accounts/` slice (open decision 7, for accounts; stats stays open); separate sign-up and sign-in forms with no enumeration; the email challenge (link and code, 15 minutes, used once, link from any browser through a POST confirm page, code tied to the browser by a cookie, HMAC under a Worker secret, 5 guesses, a new request voids the old); sessions (fresh id, hashed, `HttpOnly; Secure; SameSite=Lax`, host-only, 14 days renewed at most daily, 90-day cap); the 10-minute recent sign-in for sensitive actions; the sender `no-reply@kode.eus`. Alternatives: one shared form, sign in on click, a code only, `users` as the table name.
- [x] Add it to [docs/decisions/README.md](../../../docs/decisions/README.md).
- [x] [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md): Data lists `accounts` (email), `sessions` and `email_challenges` for #11, not `users`; Auth points at 0018; open decision 7 settled for accounts, still open for stats.
- [x] Add Account, Session and Email challenge to `## Planned terms` in [docs/GLOSSARY.md](../../../docs/GLOSSARY.md) (_Kontua_ and _Saioa_ confirmed by the user).

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] No doc still says the accounts table is `users`.

## Phase 3: Ask to sign up or sign in ✅

**Description:** The two request use cases, the challenge they make and the email they choose, with the ports and fakes they need. No completion yet.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B2, B4, B5, B6, B12, B17): `src/accounts/application/request-sign-up.acceptance.test.ts`, driving `requestSignUp` with the fake stores and the fake `EmailSender`, which records what it was asked to send and can be told to fail
- [x] Acceptance test (B3, B4, B5, B6, B12, B17): `src/accounts/application/request-sign-in.acceptance.test.ts`, the same for `requestSignIn`
- [x] Unit test (B5): `src/accounts/domain/email-address.test.ts`, normalising and validating an address (trimmed, lowercased, ASCII only, so `iñaki@…` is refused and a punycode domain `xn--…` passes, one `@`, a dot in the domain, at most 254 characters)
- [x] Unit test: the code is 6 digits, zero-padded, drawn without bias (no modulo on a byte)
- [x] In both acceptance tests (B23): the fake `Logger` holds no address, token or code

**To-do:**

- [x] `src/accounts/domain/`: `email-address.ts` (`parseEmailAddress`), `account.ts` (`Account`), `email-challenge.ts` (`EmailChallenge`, its purposes, `CHALLENGE_LIFETIME_MS`, `MAX_FAILED_GUESSES`)
- [x] `src/accounts/application/`: the ports `AccountStore`, `EmailChallengeStore`, `EmailSender`, `Clock`, `SecretHasher`, `Logger` (with `shared-logger.ts` and `in-memory-logger.ts` in `infrastructure/`); `request-sign-up.ts`, `request-sign-in.ts` and the helper they share (`send-challenge.ts`)
- [x] `src/accounts/infrastructure/`: `in-memory-account-store.ts`, `in-memory-email-challenge-store.ts`, `in-memory-email-sender.ts`, `fixed-clock.ts`, and `web-crypto-secret-hasher.ts` (SHA-256 for tokens, HMAC-SHA-256 for codes, runnable in tests and `workerd`)
- [x] The link is `https://app.kode.eus/hasi-saioa/egiaztatu?token=<token>`, built from an app origin the caller passes (`app.localhost:<port>` under `next dev`), never from the request's host
- [x] Write **Account** and **Email challenge** to the glossary's `## Terms`, removing them from `## Planned terms`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Every request answers the same `sent` for every account state.

## Phase 3b: Move the request use cases to aggregates and repositories ✅

**Description:** A refactor to [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md), before phase 4 builds on the model: the domain types become immutable classes, the stores become repositories, and the domain decisions the stores held move to the use cases. Behaviour stays as phase 3 proved it, so its acceptance tests change only in how they seed and read the fakes.

**Outside-in TDD checklist:**

- [x] The phase 3 acceptance tests stay green through every step, seeding accounts through `save`
- [x] Unit test: `src/accounts/domain/account.test.ts`: `Account.create` gives a new id; `restore` gives back what it was given
- [x] Unit test: `src/accounts/domain/email-challenge.test.ts`: `EmailChallenge.create` expires in 15 minutes with no failed guesses; `restore` gives back what it was given

**To-do:**

- [x] `src/accounts/domain/account.ts` and `email-challenge.ts`: immutable classes with a private constructor, `create`, `restore` and a `#` field; `EmailChallenge` loses `usedAt`
- [x] `src/accounts/application/`: `AccountRepository` replaces `AccountStore` (no `createOrGet`), and `EmailChallengeRepository` replaces `EmailChallengeStore` (no `add`)
- [x] `send-challenge.ts`: deletes the address's earlier challenges, then saves the new one (B6)
- [x] `src/accounts/infrastructure/`: `in-memory-account-repository.ts` and `in-memory-email-challenge-repository.ts` replace the stores; `testing.ts` follows
- [x] Glossary: Account and Email challenge point at the classes and repositories, and the Account entry's `Rename pending` line goes

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] No `Store` or `createOrGet` is left in `src/accounts/`.

## Phase 4: Complete a challenge and keep a session ✅

**Description:** Completing a challenge by link or by code, creating the account on sign-up and starting a session; reading a session with its renewal, and signing out.

**Outside-in TDD checklist:**

- [x] Acceptance test (B7, B8, B10, B11, B12, B19): `src/accounts/application/complete-challenge-by-link.acceptance.test.ts`, after a request through the phase 3 use cases, with the fake clock moved past 15 minutes where needed, and two sign-ups for one address completed together (one fails, B10)
- [x] Acceptance test (B7, B8, B9, B10, B11, B18, B19, B24): `src/accounts/application/complete-challenge-by-code.acceptance.test.ts`, the same by code, with a missing challenge id, wrong codes up to the 6th, and spaces and dashes; each failure's reason in the fake `Logger`, and no code or session id
- [x] Acceptance test (B13, B14, B16, B20): `src/accounts/application/current-session.acceptance.test.ts`, with the clock at 13 days, 14 days and a day, 89 and 91 days; a session found expired is logged, a valid one isn't
- [x] Acceptance test (B15): `src/accounts/application/sign-out.acceptance.test.ts`
- [x] Unit test (B13): `src/accounts/domain/session.test.ts`, the renewal rule (`renew`) from signed-in at, last used at and now

**To-do:**

- [x] `src/accounts/domain/session.ts`: `Session`, an immutable class with `create`, `restore` and `renew(now)`; `SESSION_IDLE_MS` (14 days), `SESSION_MAX_MS` (90 days)
- [x] `src/accounts/application/`: the `SessionRepository` port; `complete-challenge-by-link.ts`, `complete-challenge-by-code.ts` and the helper they share (`start-session.ts`, which deletes the completed challenge, ends the browser's earlier session, and finds the account by email or creates it with `Account.create` and `save`); `current-session.ts`; `sign-out.ts`
- [x] Code comparison in constant time (compare the HMACs, not the digits)
- [x] The completions log why a challenge failed (B24), and `currentSession` a session it finds expired, through the shared `Logger` port
- [x] `src/accounts/infrastructure/in-memory-session-repository.ts`
- [x] Write **Session** to the glossary's `## Terms`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Every failure to complete a challenge answers the same `failed`.

## Next step

Every phase is done: the plan is complete. Next on the board: `02-sign-in-adapters.plan.md`. Run `/execute-plan .agents/plans/accounts`.
