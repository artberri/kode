# 0019: Shared modules have layers, and slices may use their ports

**Status:** Proposed

## Context

Slices are organised in layers ([AGENTS.md](../../AGENTS.md#architecture)): `domain/` is pure, `application/` holds the use cases and the ports they need, and `infrastructure/` holds the adapters, and oxlint keeps each layer to what it may import. `src/shared/` had no layers: each module there was a flat folder. That was fine for pure helpers (`routing`, `uuidv7`), but `observability` holds all three kinds of code: the `LogEntry` type and its line format, `runCommand` and the request context, and the code that writes to `console`.

[0017](0017-logging.md) also sent what a status can't carry through "a slice's `Logger` port". The accounts slice built that port, but nothing in it is about accounts: its entries are the shared `LogEntry`, and its adapter and fake hold no slice logic. Every slice logs to the same Workers Logs, so each would carry the same three files.

## Decision

- **A shared module may have the same layers as a slice,** `domain/`, `application/` and `infrastructure/`, with the same import rules, which oxlint enforces for `src/shared/*/<layer>/` as for `src/*/<layer>/`. A module that is only pure helpers stays flat.
- **A slice reaches a shared module's layers as its own:** its `domain/` and `application/` may use the module's `domain/` and `application/` (`application/` only from `application/`), and only its `infrastructure/` and tests may import the module's adapters. A module's `index.ts` exports only its `domain/` and `application/`, and adapters are imported by path, so the layer rules see them.
- **A slice declares its own ports,** named for what its use cases need. **It may use a shared module's port instead when the resource behind it is shared** by every slice and nothing about it is the slice's own. `Logger` is the first: every slice takes it from `@/shared/observability`.
- **Observability is layered:**
    - `domain/`: `LogEntry` and `formatLogLine`, pure: the account's id is passed in.
    - `application/`: the `Logger` port, the request context, and `runCommand`, which needs the use case's `Logger`.
    - `infrastructure/`: `ConsoleLogger`, which writes to Workers Logs with the context's account id, and `InMemoryLogger`, its fake.
- **This replaces the "a slice's `Logger` port" part of 0017's How only.** Everything else in 0017 stands: one line per command, the closed `LogEntry`, nothing personal, the account's id from the request context.

## Alternatives considered

- **Flat shared modules, and a `Logger` port per slice,** as 0017 had it. It would let a slice type its own `reason` values (`wrong-code`, `expired`), but nothing uses that, every slice would carry the same three files, and the layer rules wouldn't see inside `src/shared/`.
- **No port: use cases call a shared `log` directly.** Fewer moving parts, but tests could only read the lines by spying on `console`, against the project's preference for fakes over mocks.
- **Shared ports as a named exception per port** in AGENTS.md. Each new shared service would need its own exception; one rule about shared resources covers them all.

## Consequences

- A new slice logs with no files of its own: it takes `Logger` as a dependency and, in tests, an `InMemoryLogger`; production wiring gives it a `ConsoleLogger`.
- `runCommand` takes the use case's `Logger`, so a command's line goes wherever the use case's other lines go.
- The request context lives in `application/`: it is built on `AsyncLocalStorage`, a runtime facility, not I/O.
- Whether a port is shared is a judgement call made in review: one whose resource could differ per slice (a store, a sender) stays in the slice.
- In `.oxlintrc.json`, the `src/shared/**` override comes before the layer overrides, so they apply inside shared modules, and the layer patterns list `@/shared/*/application` and `@/shared/*/infrastructure` again after the `!@/shared/**` negation.
- 0017 is marked partly superseded by this record once it is accepted.
