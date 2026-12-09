# Research: Dependency injection for the use cases

**Date:** 2026-12-03
**Status:** Feasible: direction chosen, see [0022](../decisions/0022-command-query-classes-and-diod.md) (Accepted)

## Summary

The accounts use cases are functions that take their adapters as a `dependencies` object, and nothing builds those objects yet: plan 03 does, and plan 02's adapters decide how they are built. This compares hand-written composition functions ("Pure DI") with a container, chiefly [diod](https://github.com/artberri/diod) with manual registration, and briefly awilix, typed-inject and brandi. Both Pure DI and diod run on `workerd` without `reflect-metadata`.

The first pass leaned towards Pure DI because the code is written as functions and interfaces. Discussion settled that abstract classes as ports and classes as use cases are acceptable, and that a `Command`/`Query` base class is worth having on its own, since it makes the one-log-line-per-command rule structural. With that, diod's need for class identifiers costs nothing extra, and its build-time checks, scopes and tags come for free: the direction is diod with manual registration, recorded as [0022](../decisions/0022-command-query-classes-and-diod.md). See [Direction chosen](#direction-chosen).

## Current state

- **Use cases are functions** taking `(input, dependencies)`, such as `completeChallengeByCode({ challengeId, code }, dependencies)`. Each declares its dependencies as an interface (`CompleteDependencies`, `RequestDependencies`).
- **Ports are TypeScript interfaces** (`AccountRepository`, `EmailSender`, `Clock`, `SecretHasher`, `Logger`), with in-memory fakes in `infrastructure/`.
- **Tests already compose by hand:** `signInDependencies(now)` in `src/accounts/infrastructure/testing.ts` builds the fakes as one object, checked with `satisfies`.
- **No caller and no bindings read yet.** Plan 02 adds the D1 repositories, the email adapter and a `kode-jobs` cron Worker (not Next.js, gets `env` in `scheduled()`); plan 03 has one to-do: "One function wires the use cases to the D1 stores, the Cloudflare email sender, the Web Crypto hasher and `CHALLENGE_SECRET`, from `getCloudflareContext()`".
- **Decisions in force:** 0021 has `src/app/` wire event handlers per request, "the only place that knows both slices"; 0019 lets a slice take shared ports (`Logger`); 0001 means any library comes from npm through `bun.lock`.
- **Toolchain constraints:** TypeScript 7 (`tsc` and `tsc --lsp`), Next.js on SWC/Turbopack, Vitest on esbuild, oxlint with type-aware rules. esbuild drops decorator metadata, so anything relying on `emitDecoratorMetadata` would fail in the tests.

## Findings

### How bindings reach the code on Cloudflare

- Inside Next.js routes and server actions, bindings come from `getCloudflareContext()`, called while a request runs; OpenNext treats a call at module scope as static-generation time and asks for `{ async: true }` there.
- The jobs Worker gets `env` as an argument to `scheduled()`.
- Since March 2025, `import { env } from "cloudflare:workers"` exposes bindings at module scope, but calls on them (a KV read, a D1 query) still fail outside a request, a client built at module scope keeps a secret's old value after it changes, and the module doesn't exist under `next dev` (Node).
- So the graph is cheapest to build per request or per job run, from an `env` object passed in: the same function then serves Next.js, the jobs Worker and tests. Building a handful of adapter objects per request costs microseconds; the one costlier step today is `WebCryptoSecretHasher` importing its HMAC key, which can be cached per isolate by secret if it shows up.

### Hand-written composition (Pure DI)

- Mark Seemann's _Composition Root_: one place at the application's entry point composes the whole object graph, by hand or with a container; only applications have one. He argues a type-safe container adds little over plain code, since the compiler already checks hand-written composition.
- Here it means a function per slice, such as `accountsDependencies(env)` in `src/accounts/infrastructure/`, returning the adapters as one object that `satisfies` every use case's dependencies interface. Routes and server actions call it once per request; the jobs Worker once per run; tests keep their fakes.
- **Strengths:** no library, nothing at run time to fail, the type checker proves every use case gets every port, works unchanged on Node and `workerd`, and matches the function-and-interface style and the test helpers already written.
- **Costs:** lifetimes (once per isolate versus once per request) are expressed by where the code builds an object, not declared; wiring event handlers across slices (0021) is code in `src/app/`; with many slices, the composition functions repeat themselves.

### diod with manual registration

From the local copy at `../diod` (v4.0.0, MIT, no dependencies, under 2 kB minified and gzipped, ESM build, Node 22 or later for its tooling):

- **No `reflect-metadata` needed:** `build({ autowire: false })` with `withDependencies([...])` on each class, or `useFactory((c) => ...)` / `useInstance(...)`, never reads `Reflect`. Autowiring is the only path that does, and its docs warn that esbuild (Vitest) drops the metadata it needs.
- **Identifiers are classes:** `register(Identifier)` takes a class, concrete or abstract, because interfaces don't exist at run time. Every port would become an `abstract class` (`implements` still works on it, so fakes and adapters barely change), and every use case a class (or a factory registered under a class token), unlike the plain interfaces and functions written so far.
- **Type safety:** `c.get(Identifier)` is typed by its class, so factories are fully checked. `withDependencies([...])` is positional and checked at `build()` only for registration and count (`constructor.length`), not for each parameter's type; a destructured or defaulted parameter lowers `length`. Factories are the safer style.
- **Build-time verification:** `build()` throws on a missing registration or a circular dependency, before any request runs.
- **Scopes:** transient (the default), singleton, and "per request", where a request is **one `container.get()` call**, not an HTTP request. A container built at module scope with bindings inside would carry them across requests, so the per-HTTP-request graph needs either a builder run per request (`build()` re-verifies each time; cheap at this size) or factories that read the bindings from the request context.
- **Tagging** (`addTag`, `findTaggedServiceIdentifiers`) fits 0021's handler registration: tag each handler, and the publisher collects them.
- **Fit:** the container's `ContainerBuilder` code lives in the composition root only; the domain and application layers stay free of diod when the identifiers are the slice's own abstract classes and no `@Service()` decorator is used.

### Other containers, briefly

- **awilix** (v14.0.1): no decorators; `asFunction` and `asClass` with the default `PROXY` injection mode hand a function a typed "cradle" object, which matches `(input, dependencies)` closely; `createScope()` gives a real per-HTTP-request child container. Keys are strings, so a missing registration fails at resolve time, not at compile time. It ships a `workerd` export condition, but depends on `fast-glob` for `loadModules`. `CLASSIC` mode parses parameter names and breaks under minification.
- **typed-inject** (v5.0.0, last published December 2024): no decorators, type-safe through `static inject = ['a', 'b'] as const` tokens on classes and factories. Its typing is the strictest of the containers, at the cost of string tokens on every class.
- **brandi** (v5.1.0): token-based, no decorators; similar trade-offs to typed-inject.

None of them changes the binding constraints above: each still needs a graph built per request or a child scope per request.

## Direction chosen

- **Use cases are classes** extending `Command<Input, Output>` or `Query<Input, Output>` from a new `@/shared/building-blocks` module. `Command.execute` runs the protected `handle` through `runCommand`, so B20-style logging holds by construction; `Query.execute` logs nothing.
- **Ports are abstract classes** with abstract members only, implemented by adapters and fakes. Repository ports extend an abstract `Repository<Aggregate>`: the generic base is one runtime object for every aggregate, but each `AccountRepository`, `SessionRepository` is its own class, so diod tells them apart.
- **Positional constructor parameters,** one per port.
- **diod, manual registration only:** `build({ autowire: false })`, `registerAndUse(X).withDependencies([...])` for classes, `useFactory`/`useInstance` for adapters holding bindings or secrets. One container per request or job run, built from `env`.
- **`withDependencies` is typed from diod 4.1.0.** It used to take `Identifier<unknown>[]`, so swapping two dependencies compiled and built. 4.1.0 checks the list against the registered class's constructor parameters: a wrong order, type or count is a compile error. A prototype with this project's strict settings and port shapes (an abstract `Repository<A>` extended per aggregate, a `Command` base with a protected constructor) confirmed it catches a swapped `Clock`/`Logger`, an `AccountRepository` passed for a `SessionRepository` and a missing dependency. Its limits: classes are compared by shape, so two ports with the same members need a `declare`d `kind` to be told apart; an optional parameter without a default, or an empty constructor over a base that takes parameters, compiles but fails at `build()`.
- **Not pursued: decorator metadata.** For the record, TypeScript 7's `tsc` still emits `design:paramtypes`; Vitest 5 on Vite 8 emits it only with `oxc: { decorator: { legacy: true, emitDecoratorMetadata: true } }` in its config (checked in a scratch project); Next.js's SWC reads `experimentalDecorators` from `tsconfig.json`, and its docs advise against legacy decorators in new apps.

## Known issues and risks

| Risk                                                                                    | Severity     | Mitigation                                                                                                 |
| --------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| An adapter holding a binding or secret built at module scope and reused across requests | High         | One container per request or job run, from `env`; isolate-wide caches only for values that hold no binding |
| diod: `withDependencies` checks ports by shape only                                     | Low          | diod 4.1.0 types it; same-shaped ports carry a `declare`d `kind`; the container test catches the rest      |
| diod: "per request" scope read as per HTTP request (it means one `get()`)               | Medium       | A container per request, as 0022 says; diod 4.1.0's docs now say so too                                    |
| A subclass overriding `Command.execute` and skipping its log line                       | Low          | Convention in 0022 and review; no lint rule exists for it                                                  |
| A port gaining a non-abstract or private member, breaking every `implements`            | Low          | Ports stay abstract-only                                                                                   |
| A missing registration found only at request time                                       | Medium       | One integration test that builds the production container                                                  |
| Any container: autowiring through decorator metadata on esbuild/Oxc or SWC              | High if used | Manual registration only; no `emitDecoratorMetadata`                                                       |

## Integration path (high level)

1. **diod:** type `withDependencies` against the registered class's constructor parameters. Done: released in 4.1.0.
2. **Decision record 0022** accepted.
3. **A refactor phase before plan 02:** `@/shared/building-blocks` (with `Command`, `Query`, `Repository`, `SaveResult`, `Clock`, folding in `@/shared/persistence`); the accounts ports to abstract classes; the use cases to `Command`/`Query` classes with positional constructors; the acceptance tests to `new X(...fakes)`.
4. **Plan 02:** adapters take bindings and secrets through their constructors; the accounts slice exports its registration function; the jobs Worker builds a container per run.
5. **Plan 03:** routes and server actions build a container per request from `getCloudflareContext().env`, inside `runWithContext`, and wire 0021's handlers by tag.

## Open questions

- Measured cost of a diod `build()` per request on `workerd`: diod's benchmark gives about 50 microseconds for 50 services on Node.js; unmeasured on `workerd`.
- Where the aggregate base's `pendingEvents` lives once 0021's first event is built.
- Whether the HMAC key import is worth an isolate-wide cache, and where it would live.

## Sources

- diod: local copy at `../diod` (`README.md`, `docs/`, `src/`), v4.0.0; <https://github.com/artberri/diod>
- Mark Seemann, "Composition Root": <https://blog.ploeh.dk/2011/07/28/CompositionRoot/>; "Type-safe DI Containers are redundant": <https://blog.ploeh.dk/2022/03/14/type-safe-di-containers-are-redundant/>
- Cloudflare, importable `env`: <https://developers.cloudflare.com/changelog/2025-03-17-importable-env>; bindings: <https://developers.cloudflare.com/workers/runtime-apis/bindings/>
- OpenNext for Cloudflare, bindings and `getCloudflareContext`: <https://opennext.js.org/cloudflare/bindings>
- awilix README (v14): <https://github.com/jeffijoe/awilix>; npm metadata for awilix, typed-inject and brandi
- This repository: `src/accounts/`, `.agents/plans/done/2026-12-09-accounts/02-sign-in-adapters.plan.md`, `03-sign-in-pages.plan.md`, decisions 0019 and 0021
