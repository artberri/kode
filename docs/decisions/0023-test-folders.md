# 0023: Tests in `__tests__/`, fakes and test helpers in `__testing__/`

**Status:** Accepted

## Context

Every test sits next to the file it tests (`request-sign-up.ts` beside `request-sign-up.acceptance.test.ts`), and the in-memory fakes and test helpers sit among the adapters in `infrastructure/` (`in-memory-email-sender.ts` beside `web-crypto-secret-hasher.ts`, `testing.ts`, `testing-use-cases.ts`). As slices grow, half of each folder's listing is test code, and nothing tells a fake apart from a production adapter.

Nothing test-only ships today: the Worker bundle holds only what a route reaches through imports, and no route imports a fake. That is a convention, though: a route that imported `InMemoryEmailSender` by mistake would ship it, and no check would notice.

Moving all tests to a top-level `test/` tree was considered and rejected (see Alternatives considered).

## Decision

- **Under `src/`, test files go in a `__tests__/` folder inside the folder they test:** `src/accounts/application/__tests__/request-sign-up.acceptance.test.ts` tests `src/accounts/application/request-sign-up.ts`. Each test stays one step from its code and moves with its folder.
- **Fakes and test helpers go in a `__testing__/` folder** inside the `infrastructure/` of the slice or shared module that owns the port, or beside the module they help test: the in-memory repositories, senders and loggers, `FixedClock`, the fixtures, the component harnesses and the helpers that wire them (`src/accounts/infrastructure/__testing__/`, `src/qr-code/infrastructure/ui/__testing__/`, `src/shared/db/__testing__/`). A fake is still an adapter of its port, so contract tests run against it as they do against the real one.
- **Only tests and other `__testing__/` code import from `__testing__/`.** An oxlint `no-restricted-imports` rule enforces it, so a fake can't reach the Worker bundle.
- **The file suffix names the test's kind:** `.test.ts` unit, `.acceptance.test.ts` acceptance, `.integration.test.ts` integration, `.contract.test.ts` contract, and `.test.tsx` component, which runs in `happy-dom`. A component test split by topic may add the topic before the suffix (`generator.wifi.test.tsx`).
- Both folders start with `_`, so the App Router treats them as private under `src/app/` and never makes a route of them.

## Alternatives considered

- **Keep tests and fakes beside the code.** No move, and a missing test is visible at a glance, but folders keep mixing code and tests, and fakes stay indistinguishable from adapters.
- **A top-level `test/<slice>/{unit,acceptance,fixtures,fakes}` tree.** A clean split, but tests drift from their code on renames, imports climb back into `src/`, and fakes end up far from the ports they implement and the contract tests that check them.

## Consequences

- Every existing test file and fake moves (about 90 tests in 19 folders), with `git mv` so history follows; `@/shared/db/testing` becomes `@/shared/db/__testing__`.
- AGENTS.md (Architecture tree and Testing), `CONTRIBUTING.md`, `docs/PRE_PR_REVIEW.md`, `docs/KNOWN_NON_ISSUES.md` and the `create-plan` and `execute-plan` skills change their paths to match. Plans already written keep their old paths, and the next phase that touches them follows this record.
- The tests of `scripts/` and `.claude/hooks/` stay beside their scripts: they are a few files each, outside the app.
- Vitest finds tests by file name (`src/**/*.test.ts`), and the oxlint overrides for tests match `src/**/*.test.{ts,tsx}`, so neither config needs to change for the move. The new import rule has to be repeated in every production override in `.oxlintrc.json`, because a later override replaces an earlier one's rule rather than merging with it.
- A test imports its subject one level up (`../request-sign-up`), and its fakes from the slice's `infrastructure/__testing__/`.
