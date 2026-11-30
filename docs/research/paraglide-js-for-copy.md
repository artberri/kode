# Research: Paraglide JS for KODE's copy

**Date:** 2026-11-30
**Status:** Feasible; locale routing verified by a spike

## Summary

Can Paraglide JS (inlang) hold KODE's copy now, in Basque only, and take Spanish, English, Catalan and Galician later, on Next.js 16.4 deployed to Cloudflare Workers through OpenNext? Yes. Messages are compiled with the Paraglide CLI rather than its bundler plugin, because the plugin needs Webpack and this project builds with Turbopack. All of KODE's copy now lives in `messages/eu.json`. A spike (see [Spike results](#spike-results-locale-routing)) showed that the URL scheme we want later, Basque at `/` and the other languages under `/es/…` and `/en/…`, works on `workerd` with `cacheComponents` off and every page still static, with no proxy: a `[locale]` segment, `generateStaticParams`, and rewrites and redirects in `next.config.ts`. The cost comes with the second language: every message call has to pass `{ locale }`.

## Current state

- Next.js 16.4.6 with Turbopack (`turbopack.rules` in `next.config.ts`), React 19.3, TypeScript 7, oxlint and oxfmt, Bun, Vitest 5 with happy-dom, deployed through `@opennextjs/cloudflare`. `cacheComponents` is off on purpose (see docs/FOOTGUNS.md).
- `@inlang/paraglide-js` 3.2, compiled with its CLI by the `paraglide` script into `src/shared/i18n/paraglide/` (gitignored), with `project.inlang/settings.json` (`baseLocale: "eu"`, `locales: ["eu"]`) and `project.inlang/paraglide.config.ts` (`strategy: ["baseLocale"]`). All user-facing copy is in `messages/eu.json` (280 messages), called as `m.key()` with no locale argument. See AGENTS.md, Copy.
- Download file names come from the `download_name_<type>` messages; the domain holds no Basque.
- `country-options.ts` reads the runtime's `baseLocale` for `Intl.DisplayNames` and `Intl.Collator`.
- Component tests find elements by their Basque labels.

## Findings

### State of the project

- `@inlang/paraglide-js` 3.2.2 (2026-11-10). The repository moved from `opral` to `generaltranslation/paraglide-js`; General Translation now maintains it and recommends its own translation service in the docs. The project is active: 19 open issues, last push 2026-11-26.
- The Next.js guide and examples are still written for 2.27 and Next 16.4.0. Version 3 removed `additionalFiles` and `experimentalMiddlewareLocaleSplitting`, and its CLI now emits `.d.ts` files by default without needing TypeScript. Nothing in these changes affects a CLI-compiled Next.js app.

### Next.js 16 and Turbopack

- The official setups (SSR and SSG) use `paraglideWebpackPlugin` and **require `next dev --webpack` and `next build --webpack`**. Turbopack support is "out of scope" until unplugin supports Turbopack (issue #675). The maintainer's suggestion is to run the CLI in watch mode instead.
- So for KODE: run `paraglide-js compile --project ./project.inlang --outdir ./src/paraglide` as a step before `dev`, `build`, `typecheck`, `lint` and `test` (the way `next typegen` already runs), with `--watch` alongside `next dev`. The output is either committed or git-ignored and generated in CI. The build stays on Turbopack.
- The SSR setup (Basque at `/` and other languages behind a prefix, through `proxy.ts`) is shown with `cacheComponents: true` and `partialPrefetching`. KODE keeps `cacheComponents` off because it hangs on Workers. The spike found that it works with it off, and that KODE needs no proxy at all (see [Spike results](#spike-results-locale-routing)). The SSG setup prefixes every locale (`/eu`, `/es`) and needs no proxy.

### Cloudflare Workers and OpenNext

- Compiled messages are plain ES modules with no I/O, so they run anywhere.
- `paraglideMiddleware` relies on `AsyncLocalStorage`. Workers provide it under `nodejs_compat`, which OpenNext already requires. Issue #539: the generated server file imports `node:async_hooks`, which can break type checks in projects without `@types/node`. KODE has `@types/node`.
- URL patterns pull in a `URLPattern` polyfill (issue #874, fixed in 3.2.0 with `lazyUrlPatternPolyfill`). This only matters once routing exists.
- No KODE-like project was found running Paraglide on OpenNext, and none was found failing either.

### Basque only, no routing yet

- Messages in `messages/eu.json`, `baseLocale: "eu"`, `locales: ["eu"]`, `strategy: ["baseLocale"]`. Calls are `m.some_key()` in server and client components alike. No proxy, cookies or `AsyncLocalStorage` are involved.
- **The catch for later:** the current guide asks you to move the root layout under `[locale]`, call `await params` in every page, and pass `{ locale }` to every message call and client component, so that RSC rendering and hydration agree (issue #601 was wrong-locale partial renders under the older pattern). The spike confirmed it (see [Spike results](#spike-results-locale-routing)). The copy was moved with plain `m.key()` calls, so adding the locale is a mechanical pass over every call site.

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

## Spike results: locale routing

A throwaway branch (`spike/locale-routing`, never pushed, deleted afterwards) added `es` and `en` with invented copy (`[es] …`), moved the root layout and the home page under `src/app/[locale]/`, and tried two ways to serve Basque at `/` and the others under a prefix. Each was checked on `bun run preview` (`workerd`) and `bun run dev`, with curl and with headless Chrome over the DevTools protocol (rendered text, `lang`, canonical and `hreflang` links, console errors, exceptions and CSP reports).

### Two setups

**A, static rewrites (recommended).** `src/app/[locale]/layout.tsx` with `generateStaticParams` over `locales` and `dynamicParams = false`, and in `next.config.ts`:

```ts
rewrites() {
	return Promise.resolve({
		beforeFiles: [],
		// afterFiles, so public/ files are served first: see docs/FOOTGUNS.md.
		afterFiles: [
			{ source: "/", destination: "/eu" },
			{ source: "/:path((?!es(?:/|$)|en(?:/|$)|eu(?:/|$)|_next/).*)", destination: "/eu/:path" },
		],
		fallback: [],
	});
},
redirects() {
	return Promise.resolve([
		{ source: "/eu", destination: "/", permanent: true },
		{ source: "/eu/:path*", destination: "/:path*", permanent: true },
	]);
},
```

and in `project.inlang/paraglide.config.ts`, `strategy: ["url", "baseLocale"]` and `trailingSlash: "never"`. Paraglide's default URL patterns already put the base locale at the root and the others under `/<locale>/`, so no `urlPatterns` are needed and the URLPattern polyfill is not bundled (it is only imported for custom patterns or route strategies).

**B, Paraglide's proxy.** The `src/proxy.ts` from Paraglide's `next-js-ssr` example: `paraglideMiddleware` works out the locale and rewrites `/` to `/eu`, and no rewrites in `next.config.ts`.

| Check                               | A: static rewrites               | B: proxy                                                                                         |
| ----------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `/`, `/es`, `/en`                   | 200, own language, own `lang`    | Same                                                                                             |
| `/eu`                               | 308 to `/`                       | 200, a duplicate of `/`                                                                          |
| `/fr`, `/es/missing`                | 404                              | 404                                                                                              |
| `Accept-Language: es` at `/`        | Basque                           | Basque                                                                                           |
| Static                              | `●` SSG, `x-nextjs-prerender: 1` | Same                                                                                             |
| Headers, `Cache-Control`, CSP       | Unchanged, no CSP reports        | Same                                                                                             |
| Runs per request                    | Nothing                          | Node.js middleware, which OpenNext calls experimental and unmaintained on Cloudflare             |
| Locale reaches rendering on its own | No                               | No: the middleware's AsyncLocalStorage doesn't reach rendering, and pages are prerendered anyway |

### Every call needs `{ locale }`

With `strategy: ["url", "baseLocale"]` and a plain `m.key()`, the server renders the base locale on every page, because nothing tells it the request's locale. In setup B too. So on `/es`:

- server components render Basque, silently, with no error;
- client components render Basque on the server and Spanish in the browser, which reads the URL, and hydration fails (React error #418).

Passing the locale fixes both: `m.key({}, { locale })` in server components, with `locale` from `params` (checked with `isLocale`, `notFound()` otherwise), and in client components from a small `LocaleProvider` the layout renders and a `useLocale()` hook. With that, all three languages hydrated with no errors.

- `generateMetadata` takes `params` too, and sets `alternates`: `canonical: localizeHref("/", { locale })` and one `languages` entry per locale plus `x-default`.
- Tables of message functions (`REASONS`, `TYPE_NAMES`) stay as they are; the call becomes `fn({}, { locale })`.
- `page.tsx` becomes `async` and takes `params`, so its tests render `await Home({ params: Promise.resolve({ locale: "eu" }), searchParams: Promise.resolve({}) })`.
- A `next/link` switcher with `localizeHref("/", { locale })` moves between languages without reloading the document; `lang`, the title and the client text follow.

### Other findings

- Without `trailingSlash: "never"`, `localizeHref` gives `/es/`, but Next serves `/es` and redirects `/es/` to it, so canonical and `hreflang` links pointed at a redirect.
- A catch-all `beforeFiles` rewrite to `/eu/…` also caught `public/` files (`/manifest.webmanifest` gave 404) under `next dev` only: see docs/FOOTGUNS.md.
- Not from the spike: `next dev` reports inline-style CSP violations (`style-src 'self'`) on `main` too, and Chrome warns that `Permissions-Policy` names an unknown `browsing-topics` feature. Neither shows up as a problem on `preview`.

### URL fragments and download names

- **Download names** follow the language: they are already the `download_name_<type>` messages, so `/es` downloads `kode-<Spanish name>.png` once the call passes `{ locale }`.
- **`#sortzailea`** becomes a message per language (for example `home_generator_fragment`), used for both the section's `id` and the hero's link, because people see it in the URLs they share. Translations of it must stay URL-safe: lowercase, no spaces or accents.

### Recommended setup for the real work

1. `locales` in `settings.json`, `strategy: ["url", "baseLocale"]` and `trailingSlash: "never"` in `paraglide.config.ts`, and a `messages/<locale>.json` per language.
2. Move `layout.tsx`, `page.tsx` and their files under `src/app/[locale]/`, with `generateStaticParams` and `dynamicParams = false`; add setup A's `afterFiles` rewrites and `/eu` redirects. No `proxy.ts`.
3. A `LocaleProvider` and `useLocale()` in `src/shared/i18n/`, and `{ locale }` in every message call. This is mechanical, but touches every file that has copy. Lint can't enforce it; a test that renders `/es` and looks for Basque can.
4. `generateMetadata` with `params`, canonical and `hreflang` alternates.
5. Replace `baseLocale` in `country-options.ts` with the request's locale.
6. A language switcher designed in the design system first.
7. Verify on `bun run preview`: each language renders, hydrates with no errors and stays static.

## Known issues and risks

| Risk                                                                         | Severity | Mitigation                                                                                               |
| ---------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| The bundler plugin needs Webpack                                             | Medium   | CLI compilation as a pre-step plus `--watch` in dev; Turbopack stays (done)                              |
| A message call without `{ locale }` renders Basque in another language       | Medium   | Pass the locale in every call once there is a second language; a test per language that looks for Basque |
| Paraglide's proxy setup relies on OpenNext's experimental Node.js middleware | Medium   | Don't use it: setup A needs no proxy                                                                     |
| The Next.js docs lag the library (written for 2.27, library at 3.2)          | Low      | Pin the version; read the CHANGELOG on upgrades                                                          |
| The maintainer is now a commercial translation company                       | Low      | MIT licence; messages are plain JSON and portable                                                        |

## Integration path

Done: Paraglide compiled with its CLI, all copy in `messages/eu.json`, the download names out of the domain, and the rules in AGENTS.md (Copy). Next, when a second language arrives: follow [Recommended setup for the real work](#recommended-setup-for-the-real-work).

## Open questions

- Who writes the Spanish and English translations.
- The language switcher's design, in the design system.

Answered: the proxy setup works with `cacheComponents` off on `workerd` but isn't needed (setup A); calls need `{ locale }`; the compiled output is gitignored and generated by the `paraglide` script; Turbopack picks up `--watch` output cleanly; Basque stays at `/` with the other languages prefixed.

## Sources

- https://github.com/generaltranslation/paraglide-js: `docs/getting-started/next-js.md`, `examples/next-js-ssr/README.md`, `examples/next-js-ssg/README.md`, `docs/compiling-messages.md`, `docs/variants.md`, `docs/server-side-rendering.md`, `docs/strategy.md`, `docs/configuration.md`, `CHANGELOG.md`
- Paraglide issues: #675 (Turbopack out of scope), #601 (wrong locale in RSC partial renders), #539 (`async_hooks` types), #874 (URLPattern polyfill), #878 and #880 (Vitest with virtual modules)
- https://github.com/amannn/next-intl: `docs/usage/plugin.mdx`, `docs/workflows/typescript.mdx`; issues #1362, #2442, #2455
- npm: `@inlang/paraglide-js` 3.2.2, `next-intl` 4.16.2
- KODE: `package.json`, `next.config.ts`, `docs/FOOTGUNS.md`, `src/qr-code/domain/qr-content.ts`, `src/qr-code/infrastructure/ui/country-options.ts`
