<!-- Board: ./board.md -->

# Plan: Use cases as command and query classes

**Issue:** #11 (epic #10)

## Goal

Move the accounts slice to the shape [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md) records, before plan 02 writes real adapters against its constructors: a shared `@/shared/building-blocks` module with the `Command` and `Query` bases, ports as abstract classes, and use cases as classes taking their ports through positional constructors. No behaviour changes; diod arrives in plan 02, with the first production adapters to register.

## Behaviour

- **B1.** A command leaves exactly one log line with its outcome, whatever its subclass does: a result logs its `status`, a throw logs `error` with the error's kind and reaches the caller. — _proved by:_ `src/shared/building-blocks/application/command.test.ts`, "answers what it handled and logs one line with its status and how long it took" and "logs a throw as an error with the error's kind only, and lets it reach the caller"
- **B2.** A query leaves no log line of its own. — _proved by:_ `src/shared/building-blocks/application/query.test.ts`, "answers what it handled, with no logger to write a line to"
- **B3.** Every accounts use case answers, stores, sends and logs exactly as before the move: the acceptance tests keep their assertions and change only how they build the use case. — _proved by:_ the six suites in `src/accounts/application/`, `request-sign-up`, `request-sign-in`, `complete-challenge-by-link`, `complete-challenge-by-code`, `sign-out` and `current-session.acceptance.test.ts`, with `signInUseCases` in `src/accounts/infrastructure/testing-use-cases.ts` building them by hand; the link assertions expect paths (risk 1)

## Context

### Sources

- [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md): the rules this plan applies (building blocks, `Command`/`Query`, abstract-class ports, positional constructors, no optional parameters, an own constructor per use case, a `kind` on same-shaped ports).
- [docs/research/dependency-injection.md](../../../docs/research/dependency-injection.md): why, and diod 4.1.0's typed `withDependencies` that plan 02 relies on.
- [0019](../../../docs/decisions/0019-layered-shared-modules.md) (layered shared modules), [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md) (repositories), [0017](../../../docs/decisions/0017-logging.md) (one line per command).

### Key files

| Area          | Files                                                                                                                                                                                                                                                             |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared        | [src/shared/persistence/](../../../src/shared/persistence/) (folds in), [src/shared/observability/application/logger.ts](../../../src/shared/observability/application/logger.ts), [run-command.ts](../../../src/shared/observability/application/run-command.ts) |
| Clock         | [src/accounts/application/clock.ts](../../../src/accounts/application/clock.ts), [src/accounts/infrastructure/fixed-clock.ts](../../../src/accounts/infrastructure/fixed-clock.ts) (both move)                                                                    |
| Ports         | `account-repository.ts`, `email-challenge-repository.ts`, `session-repository.ts`, `email-sender.ts`, `secret-hasher.ts` in [src/accounts/application/](../../../src/accounts/application/)                                                                       |
| Use cases     | `request-sign-up.ts`, `request-sign-in.ts`, `complete-challenge-by-link.ts`, `complete-challenge-by-code.ts`, `sign-out.ts` (commands), `current-session.ts` (query), with their acceptance tests                                                                 |
| Shared steps  | `send-challenge.ts`, `start-session.ts`, `complete-challenge.ts` (`failCompletion`), `request.ts`: stay functions taking the ports they need                                                                                                                      |
| Test helpers  | [src/accounts/infrastructure/testing.ts](../../../src/accounts/infrastructure/testing.ts) (`requestDependencies`, `signInDependencies`)                                                                                                                           |
| Lint and docs | [.oxlintrc.json](../../../.oxlintrc.json) (`@/shared/*/application` patterns already cover a new module), [AGENTS.md](../../../AGENTS.md) (Architecture)                                                                                                          |

### Contracts

- **`@/shared/building-blocks`:** `application/` exports `Command<Input, Output extends { readonly status: string }>` (public `execute(input)` runs the protected abstract `handle(input)` through `runCommand`; the protected constructor takes `(logger: Logger, clock: Clock)`, and the subclass names its `event`), `Query<Input, Output>` (public `execute`, protected abstract `handle`, no logging), the abstract classes `Repository<Aggregate>` and `Clock`, and `SaveResult`; `infrastructure/` holds `SystemClock` and `FixedClock`, imported by path. `@/shared/persistence` is deleted.
- **`Logger`** in `@/shared/observability` becomes an abstract class with the same `log(entry)`.
- **Ports:** `AccountRepository`, `EmailChallengeRepository`, `SessionRepository` (each `extends Repository<…>`), `EmailSender` and `SecretHasher` become abstract classes with abstract members only; result and input types stay types. Fakes and `WebCryptoSecretHasher` `implements` them, unchanged otherwise.
- **Use cases:** `RequestSignUp`, `RequestSignIn`, `CompleteChallengeByLink`, `CompleteChallengeByCode`, `SignOut` extend `Command`; `CurrentSession` extends `Query`. Each declares its own constructor with one positional, non-optional parameter per port; settings that aren't ports (the app origin) are not constructor parameters of a use case but part of its input, or a port, decided in phase 2 (risk 1). The `…Dependencies` interfaces go.
- **Test suites:** a unit test for each base in `src/shared/building-blocks/application/`; the six acceptance tests build their use case with `new X(...)` from the fakes.

### Dependencies

- PR #88 merged: 0022 accepted.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                            | Source   | Affects | Status                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The request use cases take `appOrigin` today, a string, which diod can't register as a class. Pass it in the input, or wrap it in a small settings port (`AppLinks`), whichever keeps the routes thinner.   | Planning | Phase 2 | Resolved: neither. The emails carry dashboard paths (`/hasi-saioa/egiaztatu?token=…`, `/izena-eman`), and the `EmailSender` adapter puts them on the app origin it is configured with (plan 02, phase 2), never a request's host. The use cases and their input lose `appOrigin`; the link assertions now expect paths, the one change to B3's assertions, and the test of a given origin goes |
| 2   | The `Command` base can't stop a subclass overriding `execute` and skipping its line: TypeScript has no `final`. Review catches it ([0022](../../../docs/decisions/0022-command-query-classes-and-diod.md)). | 0022     | Phase 2 | Resolved: we live with it; review catches it, and this phase's Verify checks it once                                                                                                                                                                                                                                                                                                           |
| 3   | Wiring with diod, the per-request container and the container test                                                                                                                                          | 0022     | —       | Deferred: plan 02, where the first production adapters exist; here it would wire only fakes                                                                                                                                                                                                                                                                                                    |

## Phase 1: Add the shared building blocks ✅

**Description:** The `@/shared/building-blocks` module with the `Command` and `Query` bases, `Repository`, `SaveResult` and `Clock` moved into it, and `Logger` as an abstract class. The accounts slice only changes its imports here.

**Outside-in TDD checklist:**

- [x] Unit test (B1): `command.test.ts`, a command answering a status and one throwing, each logging one line through the in-memory logger with the fixed clock's duration
- [x] Unit test (B2): `query.test.ts`, a query answering with nothing logged

**To-do:**

- [x] `src/shared/building-blocks/` with `application/` (`command.ts`, `query.ts`, `repository.ts`, `clock.ts`) and `index.ts`; `infrastructure/system-clock.ts` and `fixed-clock.ts`
- [x] Delete `src/shared/persistence/`; move `src/accounts/application/clock.ts` and `src/accounts/infrastructure/fixed-clock.ts`; update every import
- [x] `Logger` to an abstract class; `InMemoryLogger` and `ConsoleLogger` `implements` it
- [x] [AGENTS.md](../../../AGENTS.md) tree: the building-blocks module beside observability

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] No file imports `@/shared/persistence`.

## Phase 2: Move the accounts use cases to classes

**Description:** The ports become abstract classes and the six use cases `Command` and `Query` classes with positional constructors; the acceptance tests build them by hand. About 25 files, over the usual 15: every use case, its port and its test change together, and a half-moved slice wouldn't type-check.

**Outside-in TDD checklist:**

- [x] Acceptance tests (B3): the six suites build `new X(...)` from the fakes, assertions unchanged, green before and after

**To-do:**

- [x] Settle risk 1 (`appOrigin`)
- [x] The five ports to abstract classes
- [x] `RequestSignUp`, `RequestSignIn`, `CompleteChallengeByLink`, `CompleteChallengeByCode`, `SignOut` extend `Command`; `CurrentSession` extends `Query`; drop the `…Dependencies` interfaces and the direct `runCommand` calls
- [x] `testing.ts`: the fakes as one object still, for the tests to spread into constructors
- [ ] [AGENTS.md](../../../AGENTS.md) Architecture: ports are abstract classes; a command extends `Command` (never overriding `execute`) instead of calling `runCommand`; queries extend `Query`; positional constructors, one per port, none optional

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] No use case calls `runCommand` directly, and none overrides `execute`.

## Next step

Phase 2: the Architecture rules in AGENTS.md (abstract-class ports, `Command` and `Query`, positional constructors), then the phase's Verify.
