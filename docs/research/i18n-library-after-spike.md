# Research: Another i18n library after the locale-routing spike?

**Date:** 2026-11-30
**Status:** Not recommended (stay on Paraglide; next-intl is the one alternative worth a spike if per-call `{ locale }` proves too costly)

## Summary

The locale-routing spike ([paraglide-js-for-copy.md](paraglide-js-for-copy.md#spike-results-locale-routing)) found that with Paraglide every message call must pass `{ locale }` once there is a second language. Does another library avoid that at an acceptable price? next-intl 4.16 and Lingui 6 do: the locale is set once per request (`next/root-params`, a provider for client components) and calls take no locale. But both trade away things KODE has today: compile-time typed keys and parameters, per-message tree-shaking, and a build with no plugin in Next's pipeline. Lingui also adds an SWC plugin pinned to Next's `swc_core`. Moving to either costs about the same as Paraglide's `{ locale }` pass, because every call site changes either way. Recommendation: stay on Paraglide, add the locale through a small helper and guard it with a per-language test. Spike next-intl only if that pass proves error-prone.

## Current state

- `@inlang/paraglide-js` 3.2, CLI-compiled to `src/shared/i18n/paraglide/`, Basque only, `strategy: ["baseLocale"]`. See AGENTS.md, Copy.
- `messages/eu.json`: 280 messages, 47 with parameters, no plurals or variants yet; 18 KB raw, 4.8 KB gzip.
- 288 references to `m.*` in 34 files outside tests. 104 of them are message functions held in tables (`REASONS`, `TYPE_NAMES`, tile tables) and called when rendering. Only `qr-generator.tsx` is marked `"use client"`, but most of the 34 files run in its client graph.
- Typed calls are a project rule: `bun run typecheck` fails on a missing key or parameter (`src/shared/i18n/messages.test.ts`).
- Constraints: Next.js 16.4.6 with Turbopack, OpenNext on Workers with `cacheComponents` off, Node.js proxy experimental on OpenNext, no CDN at build or runtime ([0001](../decisions/0001-self-host-everything.md)), all pages static.

## Findings

### What every option has to solve

Next renders layouts and pages independently, so a locale set in a layout can't reliably reach a page (Paraglide #601 and #524, closed 2026-10-13 by changing its guide to explicit `{ locale }`; Lingui's docs require `setI18n` in every layout and page for the same reason). `next/root-params` (stable in Next 16, server components only) lets server code read the `[locale]` segment without threading `params`, but its getters are async. Client components still need the locale from a React context. Every library below is some arrangement of those two pieces.

### Paraglide JS 3.2 (current)

- **Locale:** explicit per call, `m.key({}, { locale })`. Paraglide's `getLocale()` is sync, so it can't read `next/root-params`, and `overwriteGetLocale` would need a per-request value set earlier, which is the race above.
- **Helpers that cut the boilerplate:** server components get `locale` from `params` (or an async `getLocale()` helper over `next/root-params`); client components from a `useLocale()` context, as in the spike. A helper that binds `{ locale }` to every message (`const m = useMessages()`) would import the whole catalog and defeat tree-shaking, so keep plain `m.key({}, { locale })`.
- **Pros:** typed keys and parameters at compile time; per-message tree-shaking (the generator's client JavaScript grew 4.8% gzip for all its copy, phase 5); no runtime parser; no plugin in Next's build; plain JSON messages, MessageFormat 2 variants, `Intl.PluralRules` for `eu`.
- **Cons:** a forgotten `{ locale }` silently renders Basque on server components and breaks hydration on client ones. Nothing in the types stops it, because the option is optional. The maintainer is now a commercial translation company (MIT licence, plain JSON, low lock-in).

### next-intl 4.16

- **Locale:** set once. `i18n/request.ts` reads `await rootParams.locale()`; `useTranslations()` and `getTranslations()` take no locale; `setRequestLocale` is now legacy. Static rendering works with `generateStaticParams`.
- **Client:** `NextIntlClientProvider` passes the whole catalog (no per-component tree-shaking: issue #1 is open) or a hand-picked subset. For KODE that is about 4.8 KB gzip per page.
- **Runtime:** `intl-messageformat` (about 15 KB min+gz) on server and client, unless `messages.precompile` is on, which is **experimental** (RFC 002).
- **Types:** keys through `AppConfig` augmentation; ICU arguments only with the **experimental** `createMessagesDeclaration`, which needs `allowArbitraryExtensions` and is untested with TypeScript 7. Tables of message functions become tables of keys, typed as message keys.
- **Turbopack:** supported through `createNextIntlPlugin`. The recent Next 16.4 bugs are fixed: #2455 in 4.15.0, #2441 and #2379 closed.
- **Routing:** the docs assume `proxy.ts` for `localePrefix: "as-needed"`. Without it, KODE keeps the spike's rewrites and redirects and builds its own `hreflang` links. No documented example of next-intl without the proxy was found, so it's unverified.
- **Workers:** no open next-intl issue on OpenNext. `use-intl` uses only `Intl`. Unverified on `workerd`.
- **Migration:** `m.key(args)` becomes `t("key", args)` with a `useTranslations()` per component, in 34 files. `{param}` stays the same; variants would become ICU `plural` and `select`. `@swc/core` and `@parcel/watcher` come in as dependencies, used at build time.
- **Pros:** no per-call locale; the most used App Router i18n library (about 4,400 stars); active (4.16.2, 2026-11-25).
- **Cons:** string keys with weaker typing unless experimental features are on; a runtime parser or an experimental precompile; a build plugin; designed around a proxy KODE avoids.

### Lingui 6.12

- **Locale:** `setI18n()` in every layout and page stores the instance in React `cache()`; `useLingui()` and `<Trans>` read it with no locale. Client components get an `I18nProvider`. `next/root-params` support landed in its example (#2645).
- **Build:** macros need `@lingui/swc-plugin` (6.7.1). SWC plugins are tied to Next's `swc_core` version, and #2423 was a crash on Next 16.0.7 for that reason. The README calls them experimental with no semver guarantee, so each Next upgrade can break the build. Alternatives are Babel (drops SWC) or the pre-1.0 `@lingui/native-tools`.
- **Types:** messages are source strings, checked by `lingui extract` and `lingui compile --strict` in CI rather than by the type checker. Catalogs are `.po`.
- **Client:** the whole catalog per locale in the RSC payload (#2224) unless catalogs are split per entry point.
- **Pros:** no per-call locale; small runtime (`@lingui/core` 2.5 KB gzip); ICU plural and select; `.po` suits translation tools.
- **Cons:** loses typed keys; fragile build plugin; a new extraction and compile workflow; unverified on Workers.

### The rest

- **i18next with react-i18next** (27.2, 18.0): a per-request instance plus a client provider; routing via `next-i18n-router`, which uses middleware; untyped keys without augmentation; plurals by key suffix, no select variants. Big ecosystem, but no gain over next-intl for this app.
- **Intlayer** (9.9): Turbopack-compatible, but the default locale at `/` needs its proxy; content declarations instead of message keys (large migration); several past Turbopack build breaks; smallest community. Telemetry not documented.
- **General Translation `gt-next`** (11.4): loads translations from its CDN at runtime by default and uses an API key; conflicts with [0001](../decisions/0001-self-host-everything.md). Rejected.
- **Hand-rolled `getDictionary` plus `next/root-params`** (the Next.js i18n guide): no library, but untyped parameters, no plurals or variants without writing them, and client components still need a context. A step down from Paraglide.

### Comparison

|                                 | Paraglide 3.2 (current)      | next-intl 4.16                          | Lingui 6.12                        |
| ------------------------------- | ---------------------------- | --------------------------------------- | ---------------------------------- |
| Locale per call                 | Yes, `{ locale }`            | No                                      | No (`setI18n` per layout and page) |
| Typed keys and parameters       | Yes, compiled                | Keys yes; parameters experimental       | No: CLI checks in CI               |
| Client payload                  | Only the messages used       | Whole catalog (4.8 KB gzip) or a subset | Whole catalog unless split         |
| Runtime parser                  | None                         | About 15 KB, or experimental precompile | Precompiled, small runtime         |
| Build integration               | CLI before `next`            | Next plugin (Turbopack loader)          | SWC plugin pinned to `swc_core`    |
| Needs a proxy for Basque at `/` | No (spike)                   | Assumed by docs; unverified without     | No                                 |
| Migration from today            | Add `{ locale }` to 288 refs | Rewrite 288 refs and the message types  | Rewrite everything, `.po` workflow |

## Known issues and risks

| Risk                                                              | Severity | Mitigation                                                                                                                      |
| ----------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Paraglide: a call without `{ locale }` renders Basque on `/es`    | Medium   | A test per language that renders each page and fails on Basque copy; optionally an oxlint JS plugin rule (JS plugins are alpha) |
| next-intl: typed parameters and precompile are experimental       | Medium   | Measure without them, or wait for them to become stable                                                                         |
| next-intl: no documented setup without its proxy                  | Medium   | A short spike with the existing rewrites before committing                                                                      |
| Lingui: SWC plugin breaks on a Next upgrade                       | High     | Pin Next and the plugin together, or use Babel; or don't pick Lingui                                                            |
| Any switch: rewrites all 34 files and the message tests in one go | Medium   | Do it with the second language, when those files change anyway                                                                  |

## Integration path (high level)

Staying on Paraglide (recommended), when a second language arrives:

1. Follow the recommended setup in [paraglide-js-for-copy.md](paraglide-js-for-copy.md#recommended-setup-for-the-real-work).
2. Add a `getLocale()` server helper over `next/root-params` and the `useLocale()` client hook in `src/shared/i18n/`.
3. Pass `{ locale }` in every call, file by file; tables of message functions stay as they are.
4. Guard it: a test per added language that renders the home page and fails on any Basque string.

If that proves error-prone, spike next-intl on a throwaway branch first: root params with the existing rewrites and no proxy, `createMessagesDeclaration` with TypeScript 7, and `bun run preview` on `workerd`.

## Open questions

- Does next-intl work with `next.config` rewrites and no proxy for Basque at `/`? Needs a spike.
- Does `createMessagesDeclaration` work with TypeScript 7's `tsc`?
- Can an oxlint JS plugin rule reliably require the `{ locale }` argument, including on message functions held in tables? JS plugins are alpha.

## Sources

- KODE: `docs/research/paraglide-js-for-copy.md` (spike results), `messages/eu.json`, `src/` (counts with `rg`), `node_modules/next/dist/docs/` (`next-root-params.md`, `16-proxy.md`)
- Paraglide: https://github.com/generaltranslation/paraglide-js, issues #601, #524, #88, #462, PR #817, `examples/next-js-ssr`
- next-intl: https://github.com/amannn/next-intl, docs `routing/setup.mdx`, `environments/server-client-components.mdx`, `usage/plugin.mdx`, RFC `rfcs/002-icu-message-precompilation.md`; issues #1, #2174, #2255, #2339, #2379, #2441, #2442, #2455; npm `next-intl` 4.16.2
- Lingui: https://lingui.dev/tutorials/react-rsc, https://github.com/lingui/js-lingui issues #2224, #2354, #2423, #2615, #2645; `@lingui/swc-plugin` README; npm `@lingui/core` 6.12.0
- OpenNext: https://github.com/opennextjs/opennextjs-cloudflare issues #678, #774, #1321, #1381
- Others: npm `i18next` 27.2.10, `react-i18next` 18.0.3, `next-intlayer` 9.9.3, `gt-next` 11.4.24; https://intlayer.org/doc/environment/nextjs; https://generaltranslation.com/en-US/docs/next/guides/local-tx; `next-i18n-router` issue #114
