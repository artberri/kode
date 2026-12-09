# 0020: Model the domain as immutable aggregates behind repositories

**Status:** Accepted

Amended 2026-12-03: `Repository` moved from `@/shared/persistence` to `@/shared/building-blocks` ([0022](0022-command-query-classes-and-diod.md)).

Amended 2026-12-09: the table definitions moved from `src/shared/db/schema/` to `reylo/schema.sql` ([0028](0028-reylo-d1.md)).

## Context

Two styles had started. The QR code slice models its domain as readonly records (`QrContent`, `QrDesign`) and pure functions over them. The accounts slice began the same way (`Account` and `EmailChallenge` are interfaces), with stores whose methods take domain decisions (`AccountStore.createOrGet` hides "this address already has an account", `EmailChallengeStore.add` hides "a new challenge voids the earlier ones"), and its plans had use cases returning domain objects to pages. Accounts, short links and bio pages are about to grow entities that change state and carry rules, so the model needs to be settled once, for every slice, before they are built.

D1 runs a batch of statements atomically but has no transaction spanning several requests, so whatever must not race has to be guarded by the database itself.

## Decision

- **Aggregates are immutable classes.** A private constructor and two factories: `create`, which checks the rules and may raise domain events ([0021](0021-in-process-domain-events.md)), and `restore`, which rebuilds an instance from storage, trusting it and raising nothing. Every change is a method that returns a new instance (`account.changeEmail(email, now): Account`). Fields are public and `readonly`, and the constructor freezes the instance, so a test compares whole instances and `JSON.stringify` shows them. A private member declared only for its type (`declare private readonly nominal: never`) makes the type nominal, so a look-alike object doesn't pass as one. Freezing can't stop a `Date` changing, so the constructor copies each date it is given. Entities compare by id.
- **Value objects are immutable too:** a class, or a branded primitive when it wraps a single value (`EmailAddress`), made only by its parsing function. They compare by value.
- **One repository per aggregate,** named `<Aggregate>Repository`, declared in `application/` and extending `Repository<Aggregate>` from `@/shared/building-blocks`: `save(aggregate)`, an upsert of the whole aggregate; `findById` (`undefined` when missing) and `getById` (throws when missing); finders named for what they look up (`findByEmail`); and `delete` where the aggregate can go. A repository takes no domain decision: the use case loads, calls the aggregate's methods, and saves.
- **The database is a projection of the domain,** not a copy. The adapter in the slice's `infrastructure/` maps an aggregate to its rows, reading its fields, and back through `restore`: types (`Date` to integer milliseconds), shape (a nested value as JSON, columns or a child table) and fields only one side has (`created_at`, `updated_at`). The table definitions stay in `reylo/schema.sql` ([0028](0028-reylo-d1.md)).
- **Concurrency is guarded by constraints.** Unique indexes stop two requests from breaking a rule at the same instant; `save` reports the conflict as a result, the shared `SaveResult` (`saved` or `conflict`, never named for one aggregate's rule; a failure of the store throws), and the use case answers with a failure the person can retry. No version column for now.
- **A use case returns its own result type,** declared in `application/` next to it and named for what its caller needs, never a domain object. Pages, routes and UI components see only those types, so nothing reaches them that the use case didn't choose to expose.
- **One style everywhere.** `src/qr-code/` predates this record and is pending migration; new code follows it.

## Alternatives considered

- **Readonly records and pure functions,** as the QR code slice has them. Light and serialisable, but anyone can build a record by hand and skip its rules, and events have to travel beside the result (`{ account, events }`).
- **Mutable classes.** Encapsulated, but every in-memory repository has to copy what it stores, or a test changes stored state through a reference it kept.
- **State in a `#` field, read through getters.** Encapsulated at run time too, but `toStrictEqual` sees no fields, so any two instances compare equal, `JSON.stringify` gives `{}`, and tests need an equality tester of their own.
- **Stores with methods named for each operation** (`createOrGet`, `add`, `changeEmail`). Atomic per call, but domain decisions end up in persistence, and each adapter re-implements them.
- **Version columns for optimistic concurrency.** They catch lost updates in general, but every aggregate would carry a version for races that are rare at this scale; added later as an additive migration if they bite.

## Consequences

- Each aggregate needs a mapper in its D1 repository, kept honest by the contract test both repositories run.
- In-memory repositories keep the instances they're given: nothing can change them.
- A rule broken by two requests at the same instant fails one of them rather than merging them; the person asks again.
- Domain types never cross into `src/app/` or `infrastructure/ui/`; each use case declares what it hands out.
- Until `src/qr-code/` migrates, the codebase has two styles; its migration is a plan of its own.
