# Research: Paraglide JS for KODE's copy

**Date:** 2026-11-30
**Status:** Feasible with caveats

## Summary

Can Paraglide JS (inlang) hold KODE's copy now, in Basque only, and take Spanish, English, Catalan and Galician later, on Next.js 16.4 deployed to Cloudflare Workers through OpenNext? Yes, as long as messages are compiled with the Paraglide CLI rather than its bundler plugin, because the plugin needs Webpack and this project builds with Turbopack. In a Basque-only setup the messages compile to plain synchronous functions with no proxy and no request context, so Workers, CSP and the tests are not affected. The cost comes when the second language arrives: Paraglide's Next.js guide moves every route under `[locale]` and passes the locale into each message call. next-intl is the main alternative: it works with Turbopack natively, but it is a runtime library and its keys are strings.

## Current state

- Next.js 16.4.6 with Turbopack (`turbopack.rules` in `next.config.ts`), React 19.3, TypeScript 7, oxlint and oxfmt, Bun, Vitest 5 with happy-dom, deployed through `@opennextjs/cloudflare`. `cacheComponents` is off on purpose (see docs/FOOTGUNS.md).
- No i18n library. Copy is written inline in components: a rough count finds about 230 strings in about 56 `.tsx` files. Most are in `src/qr-code/infrastructure/ui/`, plus `src/shared/ui/`, `src/app/page.tsx` and `src/app/layout.tsx` (metadata).
- Basque in the domain layer: `DOWNLOAD_NAMES` in `src/qr-code/domain/qr-content.ts` gives the download file names, and `export-qr-code.ts` uses it.
- Code that hard-codes the Basque locale outside the copy: `new Intl.DisplayNames(["eu"])` and `new Intl.Collator("eu")` in `src/qr-code/infrastructure/ui/country-options.ts`.
- Component tests find elements by their Basque labels.

## Findings

### State of the project

- `@inlang/paraglide-js` 3.2.2 (2026-11-10). The repository moved from `opral` to `generaltranslation/paraglide-js`; General Translation now maintains it and recommends its own translation service in the docs. The project is active: 19 open issues, last push 2026-11-26.
- The Next.js guide and examples are still written for 2.27 and Next 16.4.0. Version 3 removed `additionalFiles` and `experimentalMiddlewareLocaleSplitting`, and its CLI now emits `.d.ts` files by default without needing TypeScript. Nothing in these changes affects a CLI-compiled Next.js app.

### Next.js 16 and Turbopack

- The official setups (SSR and SSG) use `paraglideWebpackPlugin` and **require `next dev --webpack` and `next build --webpack`**. Turbopack support is "out of scope" until unplugin supports Turbopack (issue #675). The maintainer's suggestion is to run the CLI in watch mode instead.
- So for KODE: run `paraglide-js compile --project ./project.inlang --outdir ./src/paraglide` as a step before `dev`, `build`, `typecheck`, `lint` and `test` (the way `next typegen` already runs), with `--watch` alongside `next dev`. The output is either committed or git-ignored and generated in CI. The build stays on Turbopack.
- The SSR setup (Basque at `/` and other languages behind a prefix, through `proxy.ts`) is shown with `cacheComponents: true` and `partialPrefetching`. KODE keeps `cacheComponents` off because it hangs on Workers. Whether the proxy setup works with it off is **unverified**. The SSG setup prefixes every locale (`/eu`, `/es`) and needs no proxy.

### Cloudflare Workers and OpenNext

- Compiled messages are plain ES modules with no I/O, so they run anywhere.
- `paraglideMiddleware` relies on `AsyncLocalStorage`. Workers provide it under `nodejs_compat`, which OpenNext already requires. Issue #539: the generated server file imports `node:async_hooks`, which can break type checks in projects without `@types/node`. KODE has `@types/node`.
- URL patterns pull in a `URLPattern` polyfill (issue #874, fixed in 3.2.0 with `lazyUrlPatternPolyfill`). This only matters once routing exists.
- No KODE-like project was found running Paraglide on OpenNext, and none was found failing either.

### Basque only, no routing yet

- Messages in `messages/eu.json`, `baseLocale: "eu"`, `locales: ["eu"]`, `strategy: ["baseLocale"]`. Calls are `m.some_key()` in server and client components alike. No proxy, cookies or `AsyncLocalStorage` are involved.
- **The catch for later:** the current guide asks you to move the root layout under `[locale]`, call `await params` in every page, and pass `{ locale }` to every message call and client component, so that RSC rendering and hydration agree (issue #601 was wrong-locale partial renders under the older pattern). To avoid touching every call site then, wrap messages from day one: a small `useMessages()` or locale context in `src/shared/` that passes the locale, even while it is always `"eu"`.

### Basque grammar

- Variants follow MessageFormat 2: `declarations`, `selectors` and `match`, with plurals through `Intl.PluralRules`, which supports `eu` (`one` and `other`), exact-number matches and ordinals.
- Case endings on interpolated values (`{name}(e)k`, `-ri`, `-(r)en`) depend on the last sound of the value. No library solves that. The usual way is to write messages that don't put an ending on a variable, or to use `select` variants on a property known in advance. This affects Paraglide and next-intl equally.

### Type checking, linting, formatting and tests

- Compiled output is JavaScript with JSDoc plus generated `.d.ts` files. Message keys and parameters are typed, so a missing key fails `tsc`.
- The generated folder has to be left out of oxlint, oxfmt and the layer rules in `.oxlintrc.json`, and imported through an alias (for example `@/paraglide` or through `@/shared`).
- Vitest: with CLI output (`message-modules` or `locale-modules`) the tests simply import JavaScript. The Vitest issues found (#878, #880) concern the Vite plugin's `virtual-modules` layout, which KODE wouldn't use. Tests keep working because they render Basque.
- No eval or remote loading, so the Content Security Policy doesn't change.

### next-intl, briefly

|                       | Paraglide 3 (CLI)                                | next-intl 4.16                                                                    |
| --------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------- |
| Turbopack             | Only through a separate compile step             | Native (its plugin sets up a Turbopack or Webpack loader)                         |
| Runtime               | Compiled functions with per-message tree shaking | Runtime library with ICU messages; optional precompilation (experimental)         |
| Type safety           | Generated functions; keys and parameters typed   | `AppConfig` augmentation; strict parameters with an experimental declaration file |
| Without routing       | `strategy: ["baseLocale"]`                       | Documented "without i18n routing" mode (`i18n/request.ts`)                        |
| Next 16 proxy         | Only an example, which uses `cacheComponents`    | Built-in middleware, with some open Next 16 proxy issues (#1362, #2442)           |
| Adoption              | 823 stars                                        | 4,396 stars, the most used with the App Router                                    |
| Fit with KODE's style | Typed functions, compiled, no runtime            | Provider plus `useTranslations`, string keys                                      |

## Known issues and risks

| Risk                                                                                | Severity       | Mitigation                                                                                                                               |
| ----------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| The bundler plugin needs Webpack                                                    | Medium         | Use CLI compilation as a pre-step plus `--watch` in dev; keep Turbopack                                                                  |
| The SSR or proxy setup is only shown with `cacheComponents`, which hangs on Workers | Medium (later) | Before adding a second language, try the proxy setup on `bun run preview` with `cacheComponents` off, or use prefixed URLs (SSG pattern) |
| Passing the locale explicitly would touch every call site later                     | Medium (later) | Put a locale-aware wrapper in `src/shared/` from the start                                                                               |
| The Next.js docs lag the library (written for 2.27, library at 3.2)                 | Low            | Pin the version; read the CHANGELOG on upgrades                                                                                          |
| The maintainer is now a commercial translation company                              | Low            | MIT licence; messages are plain JSON and portable                                                                                        |
| Generated code meets oxlint and the layer rules                                     | Low            | Ignore the output directory; import it only through an alias                                                                             |
| Hard-coded `"eu"` in `Intl.DisplayNames` and `Intl.Collator`                        | Low            | Read the locale from the same source when languages are added                                                                            |

## Integration path (high level)

1. Install `@inlang/paraglide-js`, create `project.inlang` and `messages/eu.json`, and add a `paraglide:compile` step to the scripts and to `worktree-setup.sh`/CI. Ignore the output in lint and format.
2. Add a locale-aware messages helper in `src/shared/` (always `"eu"` for now).
3. Move the copy file by file: shared UI, then the QR forms and steps, then `page.tsx` and `layout.tsx` metadata. Move `DOWNLOAD_NAMES` out of the domain into messages, so `export-qr-code` takes the file name as input.
4. Add docs: a key-naming convention, a link from GLOSSARY.md, and the "no case endings on variables" rule for Basque.
5. Later, for the second language: decide the URL scheme, then choose the SSR proxy or SSG layout and verify it on `bun run preview`.

## Open questions

- Does the Paraglide proxy setup work with `cacheComponents` off on `workerd`? This needs a spike on `preview`.
- Should the compiled output be committed, or generated in CI and worktrees?
- What does Next do with `--watch` output changing under Turbopack HMR: a clean reload or stale modules? This needs a quick hands-on check.
- URL scheme for later languages: Basque at `/` with others prefixed, or every locale prefixed.

## Sources

- https://github.com/generaltranslation/paraglide-js: `docs/getting-started/next-js.md`, `examples/next-js-ssr/README.md`, `examples/next-js-ssg/README.md`, `docs/compiling-messages.md`, `docs/variants.md`, `docs/server-side-rendering.md`, `docs/strategy.md`, `docs/configuration.md`, `CHANGELOG.md`
- Paraglide issues: #675 (Turbopack out of scope), #601 (wrong locale in RSC partial renders), #539 (`async_hooks` types), #874 (URLPattern polyfill), #878 and #880 (Vitest with virtual modules)
- https://github.com/amannn/next-intl: `docs/usage/plugin.mdx`, `docs/workflows/typescript.mdx`; issues #1362, #2442, #2455
- npm: `@inlang/paraglide-js` 3.2.2, `next-intl` 4.16.2
- KODE: `package.json`, `next.config.ts`, `docs/FOOTGUNS.md`, `src/qr-code/domain/qr-content.ts`, `src/qr-code/infrastructure/ui/country-options.ts`
