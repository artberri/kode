<!-- Board: ./board.md -->

# Plan: Sign in with an emailed code only

**Issue:** #11 (epic #10)

## Goal

Drop the magic link from sign-in, so every sign-up and sign-in email carries only the 6-digit code: two ways in at once confused more than they helped. The link's token, its use case and its stored hash go; the code keeps every rule it has today. This lands before plan 03, so its pages are built for the code alone.

## Behaviour

- **B1.** The sign-up, sign-in and sign-in-existing emails carry the 6-digit code and no link that completes the challenge: no button, no link to copy, in the text part or the HTML part. — _proved by:_ `render-email.test.ts` › "gives the $kind email no button and no link"; `request-sign-up.acceptance.test.ts` and `request-sign-in.acceptance.test.ts` › "sends … with a 6-digit code and no link"
- **B2.** The email for an address with no account keeps its link to the sign-up page on the app origin, and still carries no code. — _proved by:_ `render-email.test.ts` › "links a no-account email to the sign-up page, with no code"; `request-sign-in.acceptance.test.ts` › "tells an address with no account so, with a link to sign up and no code"
- **B3.** A challenge stores only its code's HMAC: no token is drawn, hashed or kept. A challenge saved before the migration that drops the token's column can still be completed by its code. — _proved by:_ `request-sign-up.acceptance.test.ts` › "stores only the code's HMAC, never the code, and no token at all"; `drop-challenge-token-hash.integration.test.ts` › "leaves a challenge saved before it completable by its code"
- **B4.** Typing the code, in the browser that asked, is the only way to complete a challenge; every rule of completing it by code holds as before (15 minutes, used once, 5 guesses, the same failure for every reason, the earlier session ended). — _proved by:_ `complete-challenge-by-code.acceptance.test.ts` (the whole suite; the by-link suite is deleted)
- **B5.** The docs and the glossary describe sign-in by code only; nothing outside the decision records' history mentions a sign-in link. — _proved by:_ manual, a search of `docs/` and `src/` for the link's names (`confirmLink`, `tokenHash`, `egiaztatu`, `magic link`) during Verify

## Context

### Sources

- [brief.md](brief.md): the epic's brief, which chose a link and a code; this plan reverses the link part.
- [0018](../../../docs/decisions/0018-accounts-and-sign-in.md): the accepted record this plan supersedes in part.
- The conversation of 2026-12-04: the owner found both methods at once confusing and chose the code alone, keeping the challenge cookie; plan 03's code page redirects to sign-in without it.
- Page designs: the sign-in artboards (`Kontua…`) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>, already code-only.

### Key files

| Area      | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain    | [src/accounts/domain/email-challenge.ts](../../../src/accounts/domain/email-challenge.ts) (`tokenHash` in `EmailChallengeProps`, `NewEmailChallenge`, the constructor and `withGuess`), its `__tests__/email-challenge.test.ts`                                                                                                                                                                                                                                                                                                       |
| Use cases | [complete-challenge-by-link.ts](../../../src/accounts/application/complete-challenge-by-link.ts) and its acceptance test (deleted), [send-challenge.ts](../../../src/accounts/application/send-challenge.ts), [complete-challenge.ts](../../../src/accounts/application/complete-challenge.ts) (comments), [links.ts](../../../src/accounts/application/links.ts) (`confirmLink` goes, `signUpLink` stays), [random.ts](../../../src/accounts/application/random.ts) (`newChallengeSecrets` loses `token`)                            |
| Ports     | [email-challenge-repository.ts](../../../src/accounts/application/email-challenge-repository.ts) (`findByTokenHash` goes), [email-sender.ts](../../../src/accounts/application/email-sender.ts) (the code kinds lose `link`), [secret-hasher.ts](../../../src/accounts/application/secret-hasher.ts) (`hashToken` stays for session secrets; its comment changes)                                                                                                                                                                     |
| Adapters  | [d1-email-challenge-repository.ts](../../../src/accounts/infrastructure/d1-email-challenge-repository.ts), [**testing**/in-memory-email-challenge-repository.ts](../../../src/accounts/infrastructure/__testing__/in-memory-email-challenge-repository.ts), [register-accounts.ts](../../../src/accounts/infrastructure/register-accounts.ts), [**testing**/use-cases.ts](../../../src/accounts/infrastructure/__testing__/use-cases.ts), [ui/emails/render-email.ts](../../../src/accounts/infrastructure/ui/emails/render-email.ts) |
| Tests     | `email-challenge-repository.contract.test.ts`, `email-sender.contract.test.ts`, `cloudflare-email-sender.test.ts`, `stored-secrets.integration.test.ts`, `register-accounts.integration.test.ts`, `render-email.test.ts`, the `request-sign-up`, `request-sign-in` and `delete-expired-challenges` acceptance tests, [src/shared/db/schema/**tests**/accounts.integration.test.ts](../../../src/shared/db/schema/__tests__/accounts.integration.test.ts)                                                                              |
| Storage   | [src/shared/db/schema/accounts.ts](../../../src/shared/db/schema/accounts.ts) (`tokenHash`), a new migration from `bun run db:generate` in [migrations/](../../../migrations/)                                                                                                                                                                                                                                                                                                                                                        |
| Copy      | [messages/eu.json](../../../messages/eu.json): `email_button_sign_in`, `email_code_intro`, `email_expiry`, `email_sign_in_existing_next`                                                                                                                                                                                                                                                                                                                                                                                              |
| Docs      | [docs/GLOSSARY.md](../../../docs/GLOSSARY.md) (Email challenge), [docs/MVP.md](../../../docs/MVP.md), [docs/ROADMAP.md](../../../docs/ROADMAP.md), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/decisions/](../../../docs/decisions/README.md)                                                                                                                                                                                                                                                                        |

### Terms

- **Email challenge** (updated): a 6-digit code sent to an address to prove who owns it, valid 15 minutes and used once, only in the browser that asked, which holds the challenge's id in a cookie; completing it deletes it. It is stored as the code's HMAC, never as sent. What changed: no link, no token hash. Basque: none (the copy calls the code _egiaztapen-kodea_). Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **Decision record:** "Sign in with an emailed code only", `docs/decisions/<next number>-sign-in-by-code-only.md`, `Proposed`; it supersedes 0018's link, and 0018's status gains "Superseded in part by" it. The code commits wait until the owner accepts it.
- **`EmailMessage`:** `{ kind: "sign-up" | "sign-in" | "sign-in-existing"; to; code }` and `{ kind: "no-account"; to; link }`.
- **`EmailChallengeRepository`:** `findById`, `delete`, `countGuess`, `deleteByEmail`, `deleteExpiredBy`, and `save` from `Repository`; no `findByTokenHash`.
- **Storage:** `email_challenges` without `token_hash` or `email_challenges_token_hash_unique`, in a migration of its own; no data to keep beyond test rows.
- **Copy** (confirmed with the owner on 2026-12-04): `email_code_intro` "Idatzi egiaztapen-kode hau saioa hasteko eskatu duzun nabigatzailean"; `email_expiry` "Kodea hurrengo 15 minutuetan bakarrik izango da baliagarria, eta behin bakarrik erabil daiteke."; `email_sign_in_existing_next` "Saioa hasteko, erabili beheko kodea."; `email_sign_up_code_intro` (new, the sign-up email's own intro) "Idatzi egiaztapen-kode hau kontua sortzeko eskatu duzun nabigatzailean"; `email_button_sign_in` deleted (`email_button_create_account` and `email_link_fallback` stay for the no-account email).

### Dependencies

- Plan 02, merged. Plan 03 waits for this one.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                   | Source   | Affects | Status                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------- |
| 1   | The remote D1 may hold challenges from sign-in testing. Dropping `token_hash` keeps their rows, and a code in flight still works (B3); the column's values are lost, which nothing reads any more. | Planning | Phase 1 | Resolved: accepted                                         |
| 2   | Someone who asks on one device and reads the email on another types the code where they asked.                                                                                                     | Planning | —       | Resolved: accepted by the owner; the code keeps its cookie |

## Phase 1: Sign in with an emailed code only

**Description:** Records the decision, then removes the link from every layer in one go: the domain, the use cases, the ports, the adapters, the email, the schema and the docs. About 30 files, past the usual 15, because a removal that ripples through every layer doesn't build halfway.

**Outside-in TDD checklist:**

- [x] Acceptance tests (B3, B4): `request-sign-up` and `request-sign-in` expect an email with a code and no link, and a stored challenge with no token; `complete-challenge-by-code` keeps its assertions; the `complete-challenge-by-link` suite is deleted
- [x] Unit test (B1, B2): `render-email.test.ts`, a code email has no button and no confirm link in either part; the no-account email keeps its sign-up link
- [x] Unit test (B3): `email-challenge.test.ts` without `tokenHash`
- [x] Contract test (B3): `email-challenge-repository.contract.test.ts` loses the token-hash lookup and uniqueness cases, on the fake and on D1
- [x] Integration test (B3): a challenge saved before the new migration is still found by id and completed by code after it

**To-do:**

- [x] Write the decision record, `Proposed`, add it to the README's list and mark 0018 "Superseded in part by"; wait for the owner to accept it ([0025](../../../docs/decisions/0025-sign-in-by-code-only.md), accepted 2026-12-04)
- [x] Domain: drop `tokenHash` from `EmailChallenge` and `NewEmailChallenge`, and the link from the comments
- [x] Application: delete `CompleteChallengeByLink` and `confirmLink`; `newChallengeSecrets` draws only the code; `sendChallenge` stops hashing a token; the code kinds of `EmailMessage` lose `link`; drop `findByTokenHash` from the port
- [x] Infrastructure: the D1 repository, the in-memory fake, `registerAccounts`, `signInUseCases` and the test helpers
- [x] Storage: drop `tokenHash` from the schema and generate the migration with `bun run db:generate`
- [x] Email: no button and no link to copy for the code kinds; the copy above, and the footer lines centred at the owner's request
- [ ] Docs: MVP, ROADMAP and ARCHITECTURE say sign-in by code; write this phase's **Terms** to the glossary

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] B5: no `confirmLink`, `tokenHash`, `findByTokenHash` or `egiaztatu` left in `src/`, and no "magic link" in `docs/` outside `decisions/` and `research/`.
- [ ] `bun run db:migrate` applies the new migration to the local D1.

## Next step

Phase 1: the link is gone from the code; update the docs and the glossary, then Verify. Run `/execute-plan .agents/plans/accounts`.
