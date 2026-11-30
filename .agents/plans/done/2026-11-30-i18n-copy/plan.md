# Plan: Basque copy in Paraglide, and a locale-routing spike

## Goal

Every user-facing Basque string moves from inline literals into Paraglide messages (`messages/eu.json`), with no visible change to the site, so later languages are a translation job rather than a refactor. First, the project records its rule against third-party origins and CDNs, so the new toolchain follows it from the start. A throwaway spike then proves (or rules out) Basque at `/` with `/es/…` and `/en/…` on Cloudflare Workers, and its conclusions go into the research doc.

## Behaviour

- **B1.** Every page shows exactly the same Basque text as before: the existing component and page tests pass with their Basque assertions unchanged. — _proved by:_ `src/app/page.test.tsx` (phase 2); `qr-generator.test.tsx`, `qr-generator.content.test.tsx`, `qr-generator.download.test.tsx` (phase 4); every `qr-generator.<type>.test.tsx` and `text-area.test.tsx` (phase 5)
- **B2.** The document keeps `<html lang="eu">`, and the home page keeps its title and description. — _proved by:_ `page.test.tsx` ("names KODE and the generator in the title", "describes the generator for every content type, not only links"); manual, view the page source on `preview` for `lang`, because the layout has no test
- **B3.** Calling a message key that doesn't exist, or leaving out one of its parameters, fails `bun run typecheck`. — _proved by:_ `src/shared/i18n/messages.test.ts` ("are typed, so a missing key or a missing parameter fails the type check")
- **B4.** Downloaded files keep their names: `kode-esteka.png`, `kode-sareak.svg`, `kode-e-maila.webp` and so on, one per content type. — _proved by:_ `export-qr-code.acceptance.test.ts` ("names the file after the type's name it is given, so the name can follow the language"); `qr-generator.download.test.tsx` ("downloads kode-esteka.png…", "names a text's file kode-testua", "names an email's file kode-e-maila", "names a social profile's file kode-sareak, not after its code value")
- **B5.** Code in `src/*/domain/` or `src/*/application/` that imports messages fails `bun run lint`. — _proved by:_ manual: a deliberate import in phase 2, reverted, because oxlint has no fixture tests. Done: both `@/shared/i18n/…` and `../../shared/i18n/…` fail in `domain/` and `application/`
- **B6.** A fresh clone passes `bun install && bun run qa`, and `bun run build` works, with none of Paraglide's generated output committed. — _proved by:_ CI on the phase 2 push; locally, `qa` and `build` from an empty output folder
- **B7.** No Basque copy is left as a literal in `src/` outside the generated output. Test fixtures, which stand for what people type, are the exception. — _proved by:_ manual: a search in phase 5's Verify. Done: only doc comments quote Basque
- **B8.** `bun run preview` serves the home page and the generator with no Content Security Policy errors in the console. — _proved by:_ manual, phases 2 and 5
- **B9.** Compiling the messages makes no network requests: no plugin download, no telemetry. — _proved by:_ manual, phase 2: compile with the network off. Done
- **B10.** The home page stays prerendered: `bun run build` lists `/` as static. — _proved by:_ manual, phase 2's Verify. Done

## Context

### Sources

- [brief.md](brief.md): the request and the decisions taken in conversation.
- [docs/research/paraglide-js-for-copy.md](../../../docs/research/paraglide-js-for-copy.md): why Paraglide, why CLI compilation (Turbopack), the proxy and `cacheComponents` risk, and the open questions phase 7 answers.
- Paraglide docs: `docs/compiling-messages.md`, `docs/strategy.md`, `docs/variants.md`, `docs/file-formats.md` and `examples/next-js-ssr/README.md` in https://github.com/generaltranslation/paraglide-js.
- [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md): the current CSP and its `'unsafe-inline'` trade-off, which phase 1 records as a decision.

### Decisions

- **No third parties:** pages load nothing from other origins, and the build downloads and runs no code from CDNs (jsdelivr, unpkg, Google Fonts and the like). Packages come from npm through `bun.lock`, and fonts and assets are committed. An exception needs an accepted decision record in `docs/decisions/`, written in phase 1.
- **Version:** `@inlang/paraglide-js` 3.2.x, as a dev dependency, compiled with its CLI (`paraglide-js compile`). The bundler plugin needs Webpack, and this project builds with Turbopack. `project.inlang/` is written by hand: never run `paraglide-js init`.
- **Plugin:** `@inlang/plugin-message-format` is a dev dependency, pinned in `bun.lock`, and `project.inlang/settings.json` loads it from disk: `"modules": ["./node_modules/@inlang/plugin-message-format/dist/index.js"]`. The inlang SDK reads any module that doesn't start with `http` from the file system, resolving it against the folder that holds `project.inlang/` (`importLocalPlugins` and `absolutePathFromProject` in the SDK). Paraglide's examples use a jsdelivr URL instead, which this project doesn't. If the local load fails anyway, stop and ask: don't fall back to the CDN without an accepted decision record.
- **No telemetry:** Paraglide removed its telemetry in 2.14.0 ("Remove stale telemetry internals" in its CHANGELOG), and the inlang SDK has no telemetry code. Phase 2 still confirms that a compile makes no network requests (B9).
- **Output:** the generated code goes to `src/shared/i18n/paraglide/` and is gitignored. Importing it as `@/shared/i18n/paraglide/messages` passes the slice rule in `.oxlintrc.json` without changes. A new `no-restricted-imports` pattern keeps it out of `domain/` and `application/`.
- **When it compiles:** a `paraglide` script runs first in `dev`, `build`, `preview`, `deploy`, `lint`, `typecheck`, `qa` and `test`, as `next typegen` already does. `dev` runs the compiler in `--watch` mode alongside `next dev` with `bun run --parallel` (Bun 1.4.4 has it). CI and `scripts/worktree-setup.sh` need no changes, because they call these scripts.
- **Locale:** `baseLocale: "eu"`, `locales: ["eu"]` and `strategy: ["baseLocale"]`. Calls are `m.key()` with no locale argument. Phase 7 decides whether calls need `{ locale }` once there are several languages; if they do, adding it is a mechanical follow-up.
- **Key names:** `snake_case`, prefixed by where the text appears: `home_…`, `layout_…`, `shared_<component>_…`, `generator_<step>_…`, `form_<type>_…`, `form_common_…`, `download_name_<type>`. Interpolated values are parameters (`{fileName}`), never concatenated.
- **Call messages when rendering, never when a module loads.** A table of copy holds the message function (`title: m.home_reason_basque_title`) and calls it at render time, so the table stays a stable module-level constant and the language can follow the request later. Static `metadata` exports become `generateMetadata()`.
- **One complete message per sentence.** Never build a sentence from pieces (`${noun} luzeegia …`): each field gets its own message, so other languages can agree words and plurals.
- **Text with markup is split into separate messages** (`home_hero_title_line_1` to `_3`). The JSX keeps the markup and styling.
- **Basque grammar:** don't attach a case ending to a parameter (`{name}(e)k`). Rewrite the sentence so the value stands on its own, or use a `select` variant.
- **`DOWNLOAD_NAMES`** leaves the domain. `ExportQrCodeInput` gets `typeName: string` (the Basque name of the type, for example `"esteka"`), which the UI reads from messages. The use case still builds `kode-${typeName}.${format}`.
- **Not copy, stays in code:** brand and format names (`KODE`, `PNG · SVG · WEBP`, `WhatsApp`), URLs, and URL fragments such as `#sortzailea`. Phase 7 decides whether fragments become per-language.

### Key files

| Area           | Files                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decisions      | `docs/decisions/` (new), [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md), [docs/PRE_PR_REVIEW.md](../../../docs/PRE_PR_REVIEW.md), [AGENTS.md](../../../AGENTS.md) (`CLAUDE.md` is a symlink to it)                                                                                                                                                                         |
| Toolchain      | [package.json](../../../package.json), [.gitignore](../../../.gitignore), [.oxlintrc.json](../../../.oxlintrc.json), [.oxfmtrc.json](../../../.oxfmtrc.json), [tsconfig.json](../../../tsconfig.json), [vitest.config.mts](../../../vitest.config.mts), [.github/workflows/ci.yml](../../../.github/workflows/ci.yml)                                                                     |
| Routes         | [src/app/layout.tsx](../../../src/app/layout.tsx), [src/app/page.tsx](../../../src/app/page.tsx), [src/app/page.test.tsx](../../../src/app/page.test.tsx)                                                                                                                                                                                                                                 |
| Shared UI      | [src/shared/ui/](../../../src/shared/ui/): `password-field`, `phone-field`, `tabs`, `choice-chips`, `density-meter`, `radio-group`, `text-field`, `url-field`, `text-area`, `switch`, `swatch-picker`, `disclosure`, `date-time-field`, `segmented-control`, `qr-sticker`, `option-tiles`, `notice`, `logo`, `color-field`                                                                |
| Generator UI   | [src/qr-code/infrastructure/ui/](../../../src/qr-code/infrastructure/ui/): `content-types.tsx`, `content-step.tsx`, `design-tiles.tsx`, `design-panels.tsx`, `design-step.tsx`, `colour-panel.tsx`, `qr-preview.tsx`, `download-step.tsx`, `scan-summary.tsx`, `qr-generator.tsx`, `social-networks.ts`, `country-options.ts`                                                             |
| Forms          | [src/qr-code/infrastructure/ui/forms/](../../../src/qr-code/infrastructure/ui/forms/): every `*-form.tsx`, `content-form.ts`, `contact-checked-fields.tsx`, `event-sections.tsx`, `event-times.tsx`, `phone-number-input.tsx`, `problem-of.ts`, `too-long-error.ts`                                                                                                                       |
| Download names | [src/qr-code/domain/qr-content.ts](../../../src/qr-code/domain/qr-content.ts) (`DOWNLOAD_NAMES`), [src/qr-code/application/export-qr-code.ts](../../../src/qr-code/application/export-qr-code.ts), [export-qr-code.acceptance.test.ts](../../../src/qr-code/application/export-qr-code.acceptance.test.ts), [download-step.tsx](../../../src/qr-code/infrastructure/ui/download-step.tsx) |
| Docs           | [docs/GLOSSARY.md](../../../docs/GLOSSARY.md), [docs/research/paraglide-js-for-copy.md](../../../docs/research/paraglide-js-for-copy.md), [docs/FOOTGUNS.md](../../../docs/FOOTGUNS.md)                                                                                                                                                                                                   |

### Terms

- **Content type** (updated): unchanged definition, but each kind's download file name now comes from the `download_name_<type>` messages instead of `DOWNLOAD_NAMES`. The glossary's rule that points at `DOWNLOAD_NAMES` as its example gets updated as well. Glossary: `docs/GLOSSARY.md`. Phase 6.

### Contracts

- **Use case:** `exportQrCode` gains `ExportQrCodeInput.typeName: string`. `ExportQrCodeResult` doesn't change.
- **Downloaded files:** the names stay exactly as they are today (B4).
- **Pages:** `/` renders the same HTML text and metadata, and stays static (B1, B2, B10).
- **Shared UI:** component props don't change, so the design-system artifact needs no update. If a phase does change a prop, it updates the artifact in the same change.
- **Toolchain:** a new `paraglide` script, and `project.inlang/` and `messages/eu.json` at the repo root.
- **Test suites:** the existing tests keep their Basque strings, because the app still renders Basque. New: `src/shared/i18n/messages.test.ts`.
- **Docs:** a new `docs/decisions/` folder, with numbered decision records.

## Open questions and risks

| #   | Question or risk                                                                                                                                     | Source                         | Affects         | Status                                                                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Turbopack HMR picking up `--watch` output: clean reload, or stale modules?                                                                           | research                       | Phase 2         | Resolved: clean; `next dev` recompiles each `messages/eu.json` edit and serves it in seconds                                                                                                          |
| 2   | Does Paraglide's generated JavaScript (JSDoc plus `.d.ts`) pass TypeScript 7 strict with `allowJs: false`, and does Vitest resolve it with no alias? | research                       | Phase 2         | Resolved: `skipLibCheck: true` skips the generated `.d.ts`; imports of the `.js` resolve to the `.d.ts` beside it; Vitest resolves `@/` with `tsconfigPaths: true`. Phase 2's Verify still checks it. |
| 3   | Does the proxy setup (Basque at `/`, the others prefixed) work with `cacheComponents` off on `workerd`?                                              | research                       | Phase 7         | Resolved: yes, on `preview` with every page still SSG, but the proxy isn't needed: `[locale]` plus `afterFiles` rewrites and `/eu` redirects in `next.config.ts` do it with nothing per request       |
| 4   | Do calls need `{ locale }` (and client components a locale prop) for correct RSC and hydration?                                                      | research, Paraglide issue #601 | Phase 7         | Resolved: yes, every call. Without it the server renders Basque on `/es` (silently in server components, a hydration error in client ones), with or without the proxy                                 |
| 5   | Should URL fragments (`#sortzailea`) and download names change per language?                                                                         | conversation                   | Phase 7         | Resolved with the user: both follow the language. Download names already are messages; `#sortzailea` becomes a message per language, kept URL-safe                                                    |
| 6   | Who writes the Spanish and English translations                                                                                                      | conversation                   | after this plan | Deferred: not decided; the spike uses invented copy                                                                                                                                                   |
| 7   | Language switcher design in the design system                                                                                                        | —                              | after this plan | Deferred: the spike uses an unstyled one; the real one goes through the design artifact                                                                                                               |
| 8   | Does inlang accept a local `node_modules` path in `settings.json` `modules`?                                                                         | audit                          | Phase 2         | Resolved: yes. The SDK reads non-`http` modules from disk, resolved against the folder holding `project.inlang/`. Phase 2's network-off compile confirms it.                                          |
| 9   | Do the inlang SDK or the Paraglide CLI send telemetry?                                                                                               | audit                          | Phase 2         | Resolved: Paraglide removed its telemetry in 2.14.0, and the SDK has none. Phase 2's network-off compile confirms it.                                                                                 |

## Phase 1: Record the no-third-parties rule as decision records ✅

**Description:** Starts `docs/decisions/` and records the rule against third-party origins and CDNs (at run time and at build time), and the one CSP exception that already exists. It comes first so the Paraglide setup in phase 2 already follows it. Docs only.

**To-do:**

- [x] `docs/decisions/README.md`: what a decision record is, file names `NNNN-<kebab-title>.md`, the sections (Status: Proposed, Accepted or Superseded by NNNN; Context; Decision; Consequences), and the rule that an exception counts only once the user has accepted it.
- [x] `docs/decisions/0001-self-host-everything.md` (Accepted): no third-party origins at run time (enforced by the CSP) and no code the build downloads from a CDN (such as inlang plugins). Packages come from npm through `bun.lock`, and fonts and assets are committed. Every exception gets its own accepted decision record, and the CSP row that allows it links to that record.
- [x] `docs/decisions/0002-unsafe-inline-scripts.md` (Accepted): moves the reasoning from SECURITY_HEADERS.md's "The trade-off: `'unsafe-inline'` scripts" section into this record, including when it stops holding (user content).
- [x] `docs/SECURITY_HEADERS.md`: link `0002` in place of the moved section. Add a column to the policy table linking each exception's record. In "When to review it", require an accepted decision record before any new source is allowed.
- [x] AGENTS.md: a short **Third parties** rule in the Cloudflare section (self-host everything; exceptions only through an accepted record in `docs/decisions/`), and add `docs/decisions/` to the Review docs list.
- [x] `docs/PRE_PR_REVIEW.md`: one checklist item: no new origin, CDN or build-time download without an accepted decision record.

**Verify:**

- [x] `bun run format:check` is clean, and every link in the changed docs resolves.
- [x] The CSP in `next.config.ts` has no source the docs don't account for.

## Phase 2: Set up Paraglide and move the layout and home page copy ✅

**Description:** Installs Paraglide, compiles it before every script, and moves the first real copy (the root layout's metadata and the home page). From here on the toolchain is in place, and the phases after it only move copy. Two commits: `build: compile Paraglide messages before every script`, then `refactor(app): move the layout and home page copy into messages`.

**Outside-in TDD checklist:**

- [x] Page test (B1, B2): `src/app/page.test.tsx` passes unchanged against the page reading from messages, plus a new assertion on the title from `generateMetadata()`
- [x] Type test (B3): `src/shared/i18n/messages.test.ts` has `// @ts-expect-error` on a call to a missing key and on a call that leaves out a parameter, so `bun run typecheck` fails if either becomes valid. A runtime case checks that a known message returns its Basque text.
- [x] Manual (B5): importing `@/shared/i18n/paraglide/messages` from a `domain/` file fails `bun run lint`; revert it

**To-do:**

- [x] `bun add -d @inlang/paraglide-js @inlang/plugin-message-format` (Paraglide 3.2.x). Check the lockfile stays `bun.lock` only.
- [x] Write `project.inlang/settings.json` by hand (no `init`): `baseLocale: "eu"`, `locales: ["eu"]`, `modules: ["./node_modules/@inlang/plugin-message-format/dist/index.js"]`, and `plugin.inlang.messageFormat.pathPattern: "./messages/{locale}.json"`. Add `messages/eu.json`. Put the compiler options (`outdir: "./src/shared/i18n/paraglide"`, `strategy: ["baseLocale"]`, `emitTsDeclarations`) in `project.inlang/paraglide.config.ts`. Commit or ignore whatever else inlang writes into `project.inlang/`, according to what it is.
- [x] Add a `paraglide` script (`paraglide-js compile --project ./project.inlang`). Run it before `next typegen` in `lint`, `lint:fix`, `typecheck` and `qa`, and first in `test`, `test:watch`, `build`, `preview` and `deploy`. Have `dev` run the compiler in `--watch` mode and `next dev` together with `bun run --parallel`.
- [x] Gitignore `/src/shared/i18n/paraglide/`, and add it to `ignorePatterns` in `.oxlintrc.json` and `.oxfmtrc.json`.
- [x] Add a `no-restricted-imports` pattern for `@/shared/i18n/**` (and the relative path) to the `domain/` and `application/` overrides in `.oxlintrc.json`, with a message saying copy belongs in the UI.
- [x] Move the copy of `src/app/layout.tsx` (`metadata.description`) and `src/app/page.tsx` (hero, `REASONS`, footer, `alt` text, the sticker's `label`) into `messages/eu.json`, following the Decisions: `REASONS` holds message functions, the hero title is three messages, and both `metadata` exports become `generateMetadata()`.
- [x] Add `src/shared/i18n/messages.test.ts` (B3).
- [x] AGENTS.md: a short **Copy** section with the source file, the key naming convention, and the rules from Decisions: call messages at render time, one message per sentence, split text with markup, and no case ending on a parameter. Under Toolchain, add the `paraglide` step, the fact that its output is gitignored, and the no-`init` rule.
- [x] Update the "Basque goes only where people see it" line in AGENTS.md: copy lives in `messages/eu.json`.

**Verify:**

- [x] `bun run qa` passes with zero warnings, and `bun run format:check` is clean.
- [x] After `rm -rf src/shared/i18n/paraglide`, `bun run qa` and `bun run build` still pass (B6). The build lists `/` as static (B10).
- [x] With the network off, `bun run paraglide` succeeds and makes no requests (B9). Done under `sandbox-exec` with `(deny network*)`, which blocks `curl` in the same sandbox.
- [x] In `bun run dev`, editing a string in `messages/eu.json` shows up in the page; record what happens (risk 1). Done: `next dev` recompiled in about 20 ms and served the new text within 4 s, and again on revert. Checked with `curl`; browser HMR not observed.
- [x] On `bun run preview`, the home page looks unchanged, its source has `<html lang="eu">`, and the console shows no CSP errors (B2, B8). Done in headless Chrome, whose console log does report CSP violations: no errors, and the screenshot at 1280px matches production's byte for byte.
- [x] Note the generator's client JavaScript size from `bun run build` as the baseline for phase 5. Done: Next 16 prints no sizes, so the baseline is all of `.next/static/chunks/*.js` (only `/` ships client JS): 9 files, 909,570 bytes raw, 269,347 bytes gzip -9.

## Phase 3: Move the shared UI copy into messages ✅

**Description:** Moves the Basque defaults and labels in `src/shared/ui/` (for example "Erakutsi" and "Ezkutatu" in `password-field`, and "Herrialdea eta aurrezenbakia" in `phone-field`). This phase touches about 18 files, over the usual 15, because the changes are identical and only a few lines each, and splitting them would only add commits.

**Outside-in TDD checklist:**

- [x] Component tests (B1): every `src/shared/ui/*.test.tsx` passes unchanged

**To-do:**

- [x] Replace each user-facing literal in `src/shared/ui/*.tsx` with a `shared_<component>_…` message. Leave the props' shape as it is. Module-level tables of copy (`LEVELS` in `density-meter.tsx`) hold message functions.
- [x] Doc comments that quote Basque copy may stay as examples. Code may not hold it as a literal.
- [x] Done: the four fields' " (aukerakoa)" spans became one internal `OptionalMark` (`optional-mark.tsx`), which keeps `TextArea` and `DateTimeField` under the 50-line limit. `DensityMeter`'s level and advice, which were joined into one sentence, are one message per level.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] `git diff --stat` shows no prop or type changes in `src/shared/ui/`, so the design-system artifact needs no update.

## Phase 4: Move the generator steps' copy into messages ✅

**Description:** Moves the copy of the generator's frame and steps, everything in `src/qr-code/infrastructure/ui/` outside `forms/`: the content type names and descriptions, design tiles and panels, colours, preview, download step, scan summary, social network names and the country picker's text.

**Outside-in TDD checklist:**

- [x] Component tests (B1): `qr-generator.test.tsx`, `qr-generator.content.test.tsx` and `qr-generator.download.test.tsx` pass unchanged

**To-do:**

- [x] `content-types.tsx`, `content-step.tsx` (`MORE_TYPES`), `qr-generator.tsx` (`TicketCard`'s `label`): move to `generator_…` messages. Done, with `qr-preview.tsx` and `scan-summary.tsx`, whose labels come from `content-types.tsx`: each preview label is one complete message per type, and the "…, mezua idatzita" endings are separate messages. `useDesign()` moved into `design-step.tsx` to keep `qr-generator.tsx` under 10 imports.
- [x] `design-step.tsx` (`DESIGN_TABS`), `design-tiles.tsx`, `design-panels.tsx`, `colour-panel.tsx` (`WARNINGS`), `qr-preview.tsx`: move. Their tables hold message functions. Done: tile tables hold `LabelledTile`s, turned into `OptionTile`s when rendering. Also, agreed with the user: the palette presets' Basque `name` left the domain (`palette-presets.ts`), and `colour-panel.tsx` names each preset by id from `generator_design_palette_<id>` messages.
- [x] `download-step.tsx`: move, using parameters for interpolated values (`Deskargatuta: {fileName}`). `FAILED` holds a message function.
- [x] `scan-summary.tsx`, `social-networks.ts`, `country-options.ts`: move. Brand names (`Instagram`, `WhatsApp`) stay in code. The `"eu"` passed to `Intl.DisplayNames` and `Intl.Collator` comes from the runtime's `baseLocale` instead of a literal. Done: `scan-summary.tsx` moved with the content types; `social-networks.ts` holds only brand names, URLs and sample usernames, so nothing moved.

**Verify:**

- [x] `bun run qa` passes with zero warnings.

## Phase 5: Move the content forms' copy into messages ✅

**Description:** Moves the labels, hints and error messages of every content form, including the shared error helpers `problem-of.ts` and `too-long-error.ts`. After this phase no Basque copy is left in `src/`.

**Outside-in TDD checklist:**

- [x] Component tests (B1): every `qr-generator.<type>.test.tsx` and `text-area.test.tsx` pass unchanged, including their "…luzeegia QR baterako" assertions

**To-do:**

- [x] `too-long-error.ts`: `tooLongError` takes a message function (`(excess: number) => string`) in place of `noun`. Each caller passes its own complete message (`form_text_too_long({ excess })`, `form_sms_too_long(…)`), with no sentence built from pieces. Done: it takes the message itself, typed `(inputs: { excess: string }) => string`, so callers pass `m.form_text_too_long` with no wrapper. E-maila's and WhatsApp's "Mezu" share `form_common_message_too_long`. `social-form.tsx` went over 10 imports, so its fields moved to `social-fields.tsx` first.
- [x] `problem-of.ts`: messages with parameters. Done: it holds no copy (it only finds a field's problem), and neither does `content-form.ts`.
- [x] Every `forms/*-form.tsx`, plus `content-form.ts`, `contact-checked-fields.tsx`, `event-sections.tsx`, `event-times.tsx` and `phone-number-input.tsx`: move to `form_<type>_…` messages. Messages common to several forms go under `form_common_…`. Done: placeholders count as copy (as `shared_url_field_placeholder` did); brand and format names and `mastodon.eus` as a bare server stay. `form_common_…` holds the link errors, the phone input, "Telefono-zenbakia", "Mezua" and the invalid email. The contact phone's "(aukerakoa)" reuses `shared_field_optional`.
- [x] Check `qr-generator.harness.tsx`: its Basque is fixture data, so it stays. Done: it holds the labels the tests query by, as fixtures.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] Search `src/` (excluding tests, fixtures and `src/shared/i18n/paraglide/`) for Basque in string literals and JSX text, for example with `rg` over common Basque words and letters. Nothing turns up (B7). Done: only doc comments quote Basque. The search found two things the plan had missed, fixed in this phase as agreed with the user: `DEFAULT_DESIGN`'s `frameText: "Eskaneatu"` in `domain/` became `defaultDesign(frameText)`, fed by `generator_design_frame_text_default`, and the preview's frame-font check by object identity became `useDesign()`'s `changed`. `ColorField`'s `${id}-izena` id became `${id}-name`.
- [x] On `bun run preview`, go through every content type: the text is unchanged and there are no CSP errors (B8). Done in headless Chrome over the DevTools protocol, with every disclosure open: each type's visible text and `placeholder`/`aria-label`/`title` attributes match production (8f0a985) exactly, and neither logged a CSP violation, console error or exception. Error states are left to the component tests.
- [x] Compare the generator's client JavaScript size with phase 2's baseline and record the difference in the commit body. A large jump means the whole catalogue was bundled: investigate before going on. Done: 9 files, 955,230 bytes raw (+45,660, +5.0%), 282,149 bytes gzip -9 (+12,802, +4.8%). Only the client's messages ship: the home page's server-only copy is in no chunk.

## Phase 6: Take the download names out of the domain ✅

**Description:** `DOWNLOAD_NAMES` is the last Basque in `domain/`. The use case receives the type's name as input, and the UI reads it from messages, so file names can follow the language later.

**Outside-in TDD checklist:**

- [x] Acceptance test (B4): `export-qr-code.acceptance.test.ts` passes `typeName: "esteka"` and still expects `kode-esteka.<format>`
- [x] Component test (B4): `qr-generator.download.test.tsx` still downloads `kode-esteka.png`. Add a case for a type whose name differs from its code value, such as `social` giving `kode-sareak.png`. Done, plus an acceptance case where `typeName: "enlace"` gives `kode-enlace.svg`, which failed before the change.

**To-do:**

- [x] Add `readonly typeName: string` to `ExportQrCodeInput` and build `kode-${typeName}.${format}` from it.
- [x] Add `download_name_<type>` messages for all 11 types in `QR_CONTENT_TYPES`, with the current values. `download-step.tsx` maps `content.type` to them with an exhaustive `Record<QrContentType, () => string>`. Done: `TYPE_NAMES`, called when rendering.
- [x] Remove `DOWNLOAD_NAMES` from `src/qr-code/domain/qr-content.ts`.
- [x] AGENTS.md: the "map it to its Basque form in one table, as `DOWNLOAD_NAMES` does" example now points at the `download_name_<type>` messages.
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`: the Content type entry, and the example in its rule that points at `DOWNLOAD_NAMES`.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] `rg DOWNLOAD_NAMES` finds nothing outside `.agents/plans/done/`. Done, except this plan and `docs/research/paraglide-js-for-copy.md`, whose "Current state" and "Integration path" describe the code as it was on the research date; phase 7 rewrites that doc.

## Phase 7: Spike Basque at `/` with `/es/…` and `/en/…`, and record the conclusions ✅

> Skills: `artberri-skills:worktree`

**Description:** A throwaway experiment, not merged: on a local branch it tests whether the URL scheme we want later works on Cloudflare Workers. Only the conclusions land on `main`.

**To-do:**

- [x] Create a worktree on a local branch `spike/locale-routing`. **Never push it**, because `main` deploys on push.
- [x] Add `es` and `en` to `locales`, with invented copy in `messages/es.json` and `messages/en.json` (a prefix such as `[es] …` is fine).
- [x] Follow Paraglide's SSR example: the root layout under `src/app/[locale]/` and a `src/proxy.ts` that rewrites `/` to `/eu` and keeps `/es/…` and `/en/…`, with `strategy: ["url", "baseLocale"]` and `urlPatterns` that leave Basque unprefixed. Keep `cacheComponents` **off**. Anything that loads from another origin or CDN (such as the URLPattern polyfill) is checked against decision record `0001`. Done, as variant B, beside a variant A with no proxy (`[locale]` plus rewrites and redirects in `next.config.ts`). Paraglide's default URL patterns already leave Basque unprefixed, so no `urlPatterns` and no polyfill: `0001` isn't touched.
- [x] Check on `bun run preview` (`workerd`) and in `bun run dev`:
    - `/`, `/es/` and `/en/` each render their own language, and `/eu/` redirects to `/`.
    - `<html lang>` matches the language, and `hreflang` alternates and `canonical` are correct.
    - A browser asking for `Accept-Language: es` still gets Basque at `/`.
    - Client components (the generator) render the right language and hydrate without errors. Try both a plain `m.key()` and `m.key({}, { locale })` (risk 4).
    - An unstyled language switcher moves between languages and keeps the page.
    - Download names and `#sortzailea` per language (risk 5).
    - Pages stay static where they are today, the CSP stays clean, and the response headers and caching are unchanged.
    - Done in headless Chrome over the DevTools protocol and with curl, on both. Everything holds once every call passes `{ locale }`; `trailingSlash: "never"` keeps canonical and `hreflang` off a redirect. The trap found (a `beforeFiles` catch-all swallowing `public/` under `next dev`) went to `docs/FOOTGUNS.md`.
- [x] Write the conclusions into `docs/research/paraglide-js-for-copy.md`: a new **Spike results** section, the updated **Status**, the answers to risks 3–5 and the recommended setup for the real work. Add an entry to `docs/FOOTGUNS.md` if the spike hits a trap.
- [x] Remove the worktree and delete the `spike/locale-routing` branch (ask before deleting). Done, with the user's go-ahead: the spike was never committed, so nothing of it outlives the research doc.

**Verify:**

- [x] Only `docs/` changes reach `main`, and `bun run qa` passes there. Done, plus this plan.
- [x] `git branch --list 'spike/*'` and `git worktree list` show no leftovers.

## Next step

None: every phase is done and the plan is archived. Adding a second language starts from the recommended setup in `docs/research/paraglide-js-for-copy.md`.
