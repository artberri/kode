# 0022: Use cases are command and query classes, wired by diod with manual registration

**Status:** Accepted

## Context

The accounts slice's use cases are functions taking `(input, dependencies)`, and its ports are TypeScript interfaces. Nothing builds the real dependencies yet: plan 02 writes the D1 repositories, the email adapter and a `kode-jobs` cron Worker, and plan 03 the pages that call the use cases. How the adapters get built decides their constructors, so it has to be settled before plan 02.

Three forces shape it:

- **Bindings belong to a request.** Next.js reads them with `getCloudflareContext()` while a request runs; the jobs Worker gets `env` in `scheduled()`. Cloudflare's importable `env` reaches module scope, but calls on bindings fail outside a request and it doesn't exist under `next dev`. Anything holding a binding is built per request or job run ([research](../research/dependency-injection.md)).
- **One log line per command is a convention today** ([0017](0017-logging.md)): every command wraps itself in `runCommand`, and one that forgets breaks it silently.
- **A container needs runtime identifiers.** Interfaces vanish when compiled; string or symbol tokens are tied to their types only by convention. Abstract classes exist at run time and are implemented, not extended, like an interface. Autowiring from constructor types needs decorator metadata, which esbuild-based tools drop unless configured and which the project doesn't want to rely on.

[0020](0020-immutable-aggregates-and-repositories.md) already gives `Repository<Aggregate>` and `SaveResult` a shared home (`@/shared/persistence`), and [0019](0019-layered-shared-modules.md) lets shared modules have layers and shared ports.

## Decision

- **`@/shared/building-blocks`** holds what every slice builds on, layered as [0019](0019-layered-shared-modules.md) says: `domain/` the aggregate base and, when something compares aggregates, `Entity`; `application/` `Command`, `Query`, `Repository`, `SaveResult` and the `Clock` port; `infrastructure/` the system clock and the fixed clock tests use. `@/shared/persistence` folds into it, and `Clock` moves from the accounts slice: time is the same for every slice, as the log is.
- **Use cases are classes.** A command extends `Command<Input, Output>` and a query `Query<Input, Output>`; each implements a protected `handle(input)`, and callers use the public `execute(input)`. `Command.execute` runs `handle` through `runCommand`, so every command logs its one line by construction; `Query.execute` logs nothing. A subclass never overrides `execute`. A command's event name is a property of its class. Steps several use cases share stay functions or become application services.
- **Ports are abstract classes** in `application/`, with abstract members only, so adapters and fakes `implements` them as they would an interface. A repository port extends `Repository<Aggregate>` (`abstract class AccountRepository extends Repository<Account>`), and is its own runtime identifier. Result and input types stay types.
- **Dependencies go in through positional constructor parameters,** one per port, each a distinct type, none optional. Every use case declares its own constructor. Two ports with the same members get a `declare`d `kind` property of their own literal type, so the compiler tells them apart.
- **diod wires them, with manual registration only:** no decorators, no `reflect-metadata`, `build({ autowire: false })`. Use cases and adapters with no binding register with `registerAndUse(X).withDependencies([...])`, in constructor order: from diod 4.1.0 the compiler checks the list against the constructor, so a wrong order, type or count fails to compile. Adapters that take bindings or secrets register with `useFactory` or `useInstance` (`new D1AccountRepository(env.DB)`).
- **Each slice registers itself:** its `infrastructure/` exports a function that adds its registrations to a `ContainerBuilder`, given the bindings it needs. `domain/` and `application/` never import diod.
- **One container per request or job run.** The composition roots, `src/app/` for routes and server actions and the jobs Worker's entry, build it from that request's `env` and ask it for the use case they call. Event handlers across slices ([0021](0021-in-process-domain-events.md)) are registered there, tagged, and collected by the publisher. An isolate-wide cache is allowed only for values that hold no binding, such as an imported HMAC key.
- **Tests build use cases by hand** from the slice's fakes (`new SignOut(sessions, clock, logger)`); one integration test builds the production container, so a missing registration fails in CI rather than in a request.

## Alternatives considered

- **Functions with a dependencies object, composed by hand (Pure DI).** No library, and the compiler proves every graph. The logging rule stays a convention, lifetimes are wherever the code happens to build an object, and the composition repeats itself per slice; diod's checks, scopes and tags cover what this lacks for one small dependency maintained in-house.
- **diod with autowiring.** Shortest registrations, but it needs `emitDecoratorMetadata`, a decorator on every class, and SWC or Oxc configured to emit it in Next.js and Vitest. Manual registration keeps the toolchain as it is.
- **awilix.** No decorators and real per-request scopes, but string keys resolved at run time, and a dependency on `fast-glob`.
- **typed-inject or brandi.** Type-safe without decorators, through string or symbol tokens on every class: the weak link between token and type that abstract classes avoid.
- **Interfaces with symbol tokens.** Keeps the ports as they are, at the cost of a token per port kept in step by hand.

## Consequences

- The accounts slice moves to classes and abstract ports in one refactor phase, before plan 02 writes adapters against the new constructors.
- Every command logs by construction; reviewing a new command means checking it extends `Command` and doesn't override `execute`, which no lint rule enforces.
- A port that gains a non-abstract or private member breaks every class that implements it; ports stay abstract-only.
- Registrations are one line per class and checked by the compiler, but only by shape: it can't tell apart two ports with the same members, which is why those carry a `kind`. A class with an optional parameter, or an empty constructor over a base that takes parameters, compiles but fails at `build()`; the rules above avoid both, and the container test catches them.
- Building a container per request costs a `build()` and its checks on every request: about 50 microseconds for 50 services on Node.js by diod's own benchmark, and worth measuring on `workerd` if registrations grow into the hundreds.
- diod becomes a production dependency kept by the project's owner; replacing it later touches only the composition roots and each slice's registration function.
