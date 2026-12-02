# 0021: Publish domain events in process, awaiting their handlers

**Status:** Accepted

## Context

Slices will react to each other: deleting an account has to remove its short links' KV entries and its avatar in R2, which belong to other slices. Slices can't import each other ([AGENTS.md](../../AGENTS.md#architecture)), so the reaction needs a contract both can see. D1 can't save a change and run another slice's reaction in one transaction. A transactional outbox with a queue would make delivery reliable, but it is more infrastructure than the MVP needs. Node's `EventEmitter` (on `workerd` through `nodejs_compat`) and libraries such as `mitt` call their listeners synchronously and drop the promises they return: on Workers, work nobody awaits can be cut off once the response is sent, and a failed handler becomes an unhandled rejection.

## Decision

- **Events are plain, typed data,** past-tense facts (`{ type: "account.deleted", accountId, occurredAt }`), declared in the `domain/` of a shared events module so any slice can read them.
- **Aggregates collect them:** a method that raises an event returns the new instance with it in `pendingEvents` ([0020](0020-immutable-aggregates-and-repositories.md)).
- **The use case saves, then publishes** the aggregate's `pendingEvents` through an `EventPublisher` port, a shared port like `Logger` ([0019](0019-layered-shared-modules.md)). Never from inside the domain.
- **The real publisher dispatches in process and awaits every handler,** one after another, before the use case answers. It is ours, about twenty lines: no emitter, no library.
- **Handlers are use cases** in the subscribing slices, run through `runCommand`, so each one logs its own line, failures included.
- **`src/app/` wires it per request,** next to the other adapters, mapping each event type to its handlers with that request's bindings. It is the only place that knows both slices.
- **Tests use an in-memory publisher** that records what was published.
- **No storage and no retry.** A handler that fails leaves the change saved and its error logged. Handlers are written to be safe to run twice, and what must not be left behind gets a sweep in the jobs Worker.
- **Built with the first event** another slice handles, not before.

## Alternatives considered

- **Node's `EventEmitter` or `mitt`.** Familiar, but synchronous `emit` leaves async handlers unawaited: cut off on Workers, and their errors lost.
- **`Emittery`,** which awaits its listeners: correct, but a dependency for twenty lines.
- **A transactional outbox with Cloudflare Queues.** Nothing is lost and handlers retry, at the cost of a table, a consumer and handlers that must cope with running twice. It can replace the in-process publisher behind the same port when a lost reaction stops being acceptable.
- **Handing handlers to `ctx.waitUntil`.** A faster response, but a failure no longer reaches the request; revisit when a handler is slow.
- **Orchestrating in `src/app/`** (call one slice's use case, then the other's). Still the right tool for composing an answer, such as the data export; events are for reactions the publishing slice shouldn't know about.

## Consequences

- A slice reacts to another without importing it; adding a reaction is a handler and a line of wiring.
- A request waits for its handlers, so a slow handler slows the request.
- A failed reaction is logged but not retried; until an outbox exists, sweeps catch what matters.
- Moving to an outbox later changes the publisher and `save`, not the events, the port or the handlers.
