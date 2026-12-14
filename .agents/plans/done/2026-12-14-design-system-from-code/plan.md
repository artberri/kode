# Plan: Build the design-system artifact from the code

## Goal

Generate the design-system artifact from the repo: its components bundled from `src/shared/ui`, its stylesheet compiled from their Tailwind classes, and its brand book, tokens, fonts, READMEs and previews kept in git. The hand-written port goes away, so the artifact always shows what ships and every change to it is reviewed in a pull request.

## Behaviour

- **B1.** `bun run design-system:build` writes the artifact's `project/` files from the repo into a gitignored folder: `components/bundle.js`, `bundle.css`, `index.d.ts`, the React 19 files in `components/lib/`, and the hand-written files copied as they are. — _proved by:_ `scripts/design-system/__tests__/build.integration.test.ts`, every test reads the files `buildDesignSystem` writes and "copies %s from design-system/ as it is" and "leaves the build's own %s out"
- **B2.** The build fails when a component the bundle lists isn't exported from `src/shared/ui`, has no entry in the test props table, or a component folder in `design-system/components/` has no component in the bundle. — _proved by:_ `scripts/design-system/__tests__/build.integration.test.ts`, "fails naming a component the entry lists but src/shared/ui doesn't export" and "has an entry in the props table for every export" (the props table's type also requires an entry per export, so `bun run typecheck` fails first); the folder half: "fails naming the folder" in the same suite
- **B3.** Loaded with its React files, the built bundle puts every listed component on `window.Kode`, and each renders the same markup as the source component given the same props, Basque copy included. — _proved by:_ `scripts/design-system/__tests__/build.integration.test.ts`, "puts every component on window.Kode" and "renders %s as the source component does"
- **B4.** `bundle.js` is one classic script with no `import`, no network access and no literal `</script` or `<!--`, within the format's 6 MB; each `components/lib/` file is within 2 MB. — _proved by:_ `scripts/design-system/__tests__/build.integration.test.ts`, "is one classic script within the format's size", "reaches no network", "can inline %s" and "keeps %s within 2 MB"
- **B5.** The artifact self-hosts its fonts: `bundle.css` has `@font-face` for Unbounded and DM Sans and sets `--font-unbounded` and `--font-dm-sans`, `tokens.json` lists both files in `type.fonts`, each file is in `fonts/`, copied from `src/app/fonts/`, and nothing loads from another origin. — _proved by:_ `scripts/design-system/__tests__/build.integration.test.ts`, "self-hosts %s", "sets the variables the theme's families read", "loads nothing from another origin" and "comes with %s" and `scripts/design-system/__tests__/theme-tokens.test.ts`, "lists %s in type.fonts as %s, a file the build copies from src/app/" and `build.integration.test.ts`, "copies %s from src/app/fonts/, the site's one copy"
- **B6.** A colour, spacing, radius or stroke in `@theme` that differs from `design-system/tokens.json`, or exists in only one of them, fails a test. — _proved by:_ `scripts/design-system/__tests__/theme-tokens.test.ts`, "have the same colours", "have the same spacing", "have the same radii" and "have the same strokes"
- **B7.** Every preview in the published artifact renders live with the built bundle. — _proved by:_ manual, on the artifact's page (an artifact page can't be driven from the test suite); the build suite's "renders %s's preview with the built bundle and no error" catches a preview that breaks in happy-dom first.
- **B8.** The artifact's page is read-only and says it is changed through code (`"editing": "code"` in its index). — _proved by:_ manual, on the artifact's page.
- **B9.** Publishing sends only the files whose built content differs from what the artifact serves, then the index last, with its `lastChange` and React's version from `package.json` in `libraries`. — _proved by:_ manual, the `sync-design-system` skill's read-back (a skill's steps can't run in the test suite).

## Context

### Sources

- [brief.md](brief.md): the request, why not Storybook, and the decisions taken while planning.
- The artifact's `artifact-type/reference/format.md`: `components/lib/*.js` are "classic scripts, in order, before bundle.js; ≤2 MB each", each listed in the index's `libraries` as `{"name","version","global","file"}`; a listed `react`/`react-dom` 18 not in `lib/` loads from jsDelivr.
- The artifact's `artifact-type/reference/from-code.md`, "Built": bundle the entry "as ONE IIFE classic script that reads `window.React`/`window.ReactDOM` and assigns `window.<Namespace>`", with `react`, `react-dom` and `react/jsx-runtime` resolved to those globals; and the `"editing": "code"` section.

### Key files

| Area              | Files                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared components | [src/shared/ui/](../../../src/shared/ui/) (`button.tsx` … `url-field.tsx`; `submit-button.tsx` uses `useFormStatus` from `react-dom`); they import only `react`, `react-dom`, each other and the Paraglide messages                                                                                                     |
| Their copy        | `src/shared/i18n/paraglide/messages` (generated by `bun run paraglide`; one locale, `eu`; the runtime imports only `./messages.js`)                                                                                                                                                                                     |
| Tokens            | [src/app/globals.css](../../../src/app/globals.css) (`@theme`; `@theme inline` reads `--font-unbounded` and `--font-dm-sans`; `@layer base`)                                                                                                                                                                            |
| Fonts             | [src/app/layout.tsx](../../../src/app/layout.tsx) (`next/font/local` sets the two variables), [src/app/fonts/](../../../src/app/fonts/) (`unbounded-latin-wght-normal.woff2`, `dm-sans-latin-wght-normal.woff2`, their OFL files), [ASSETS.md](../../../ASSETS.md)                                                      |
| Tooling           | [package.json](../../../package.json) (`react` and `react-dom` 19.3.0, `tailwindcss` 4.3.3, `esbuild` installed; no `@tailwindcss/cli`), `tsc` 7.0.2 (`--declaration --emitDeclarationOnly` works on these files), [vitest.config.mts](../../../vitest.config.mts) (the `node` project includes `scripts/**/*.test.ts`) |
| Rules to change   | [AGENTS.md](../../../AGENTS.md) (Design; `CLAUDE.md` links to it), [.claude/skills/execute-plan/SKILL.md](../../../.claude/skills/execute-plan/SKILL.md) (step 4, Shared UI and UI look; Unattended runs, Sign-off and Resuming step 4), [docs/PRE_PR_REVIEW.md](../../../docs/PRE_PR_REVIEW.md) (UI section)           |

### Contracts

- **Artifact files:** every `project/` path the artifact has today keeps its path and shape; `components/lib/react.js`, `components/lib/react-dom.js` and `fonts/*.woff2` are new. The index's `libraries` lists React and React DOM at `package.json`'s version with globals `React` and `ReactDOM`; `tokens.json` `type.fonts` lists the two fonts.
- **Namespace:** `window.Kode`, with the component names the bundle's `@ds-bundle` header lists today, plus `OverflowMenuLink` and `OverflowMenuButton`.
- **Props:** the real components' props, as `index.d.ts` documents them. Where the hand-written port's props differ, the previews change, not the components.
- **Repo:** a `design-system/` folder (sources, committed), a gitignored build folder, `bun run design-system:build`.
- **Decision record:** the design system built from code record, `docs/decisions/<next number>-design-system-from-code.md`, written as `Proposed` in phase 1.
- **Page designs** (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>): unaffected. Its artboards are self-contained HTML with their own styles, none loads `window.Kode`, and its `canvas.json` links no design system (`"designSystems": []`).

### Dependencies

- Runs before plan 06's phase 2 (`.agents/plans/short-links/06-links-dashboard.plan.md`), so the shared components plan 06 still adds go through the build rather than a hand port (decided 2026-12-13).
- Phase 3 waits for the decision record's acceptance.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                 | Source       | Affects     | Status                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Does the artifact page load React 19 from `components/lib/`? The format only promises 18 by name; React 19 ships no UMD build, so the files are built here. If it refuses, the bundle bundles React 19 inside itself and lists no React library. | format.md    | Phase 1     | Resolved 2026-12-14: yes. A private test artifact listing React and React DOM 19.3.0 from `components/lib/` rendered the `Button` and `DashboardNav` previews live, with no script error in the console. |
| 2   | Move READMEs, previews, `tokens.json` and the brand book into git too.                                                                                                                                                                           | Planning     | Phase 2     | Resolved: yes, so the whole artifact comes from the repo.                                                                                                                                                |
| 3   | `tokens.json` hand-written or generated from `@theme`.                                                                                                                                                                                           | Planning     | Phase 2     | Resolved: hand-written, for its usage notes, with a drift test (B6).                                                                                                                                     |
| 4   | When to publish.                                                                                                                                                                                                                                 | Planning     | Phase 3     | Resolved: after the pull request merges, from a Claude Code session; CI has no Artifact tool. Phases 1 and 2 check in a private test artifact.                                                           |
| 5   | `"editing": "code"` locks the page for everyone.                                                                                                                                                                                                 | from-code.md | Phase 3     | Resolved: accepted cost, as every edit already comes from Claude Code.                                                                                                                                   |
| 6   | Between phase 2's copy and phase 3's first publish, an edit made on the artifact's page would be lost.                                                                                                                                           | Audit        | Phases 2, 3 | Resolved 2026-12-14: the artifact hadn't changed since phase 2's copy when phase 3 first published.                                                                                                      |
| 7   | A React upgrade leaves the index's `libraries` version stale.                                                                                                                                                                                    | Audit        | Phase 3     | Resolved: `sync-design-system` sets it from `package.json` on every publish (B9).                                                                                                                        |
| 8   | Generating `tokens.json` from `@theme`.                                                                                                                                                                                                          | Planning     | —           | Deferred: its usage notes can't come from CSS; B6 guards drift.                                                                                                                                          |

## Phase 1: Build the bundle and prove it in a test artifact ✅

**Description:** A script builds `bundle.js`, `bundle.css`, `index.d.ts` and React 19's two files from `src/shared/ui`. It is proved in a throwaway private artifact made from the Design System type, so the real one isn't touched until the approach works (risk 1).

**Outside-in TDD checklist:**

- [x] Integration test `scripts/design-system/__tests__/build.integration.test.ts` (B1, B3, B4): runs the build into a temp folder, loads `lib/react.js`, `lib/react-dom.js` and `bundle.js` into a happy-dom `Window`, and renders each component from `window.Kode` with its entry in the props table; the markup equals `renderToStaticMarkup` of the source component with the same props; checks the header, size caps and forbidden strings
- [x] Same suite (B2): a listed name with no export, or with no props-table entry, fails the build with its name. A missing props-table entry fails the type check and the suite rather than the build, so the build never imports `__testing__/`
- [x] Same suite (B5, first half): `bundle.css` has `@font-face` for both fonts, sets `--font-unbounded` and `--font-dm-sans`, and has no `http` URL

**To-do:**

- [x] `bun add -d @tailwindcss/cli@4.3.3` (the same version as `tailwindcss`)
- [x] The entry, `design-system/entry.ts`: exports the listed components from `@/shared/ui/…`, in the header's order; `design-system/tsconfig.json` extends the root one for the declaration emit
- [x] The props table, `scripts/design-system/__testing__/component-props.ts`: one entry per listed component
- [x] `scripts/design-system/build.mts` (`.mts`, as the other Node scripts in `scripts/`): `bun run paraglide` first; esbuild the entry as an IIFE assigning `window.Kode`, with `react`, `react-dom` and `react/jsx-runtime` resolved to `window.React`/`window.ReactDOM` and `process.env.NODE_ENV` set to `production`; esbuild React into `components/lib/react.js` (`window.React`) and `react-dom` merged with `react-dom/client` into `components/lib/react-dom.js` (`window.ReactDOM`, `createRoot` included), resolving `react` to `window.React` so the page has one copy of React; Tailwind CLI over `design-system/bundle.css` (imports the `@theme` from `globals.css`, sources `src/shared/ui`, adds `@font-face` for the two fonts at `../fonts/` and sets their two variables), then appends `design-system/preview.css` (the `kd-stack` and `kd-row` layout helpers the previews use); `index.d.ts` from `tsc -p design-system/tsconfig.json`, merged into one file
- [x] `"design-system:build"` in `package.json`; the output folder, `.design-system/`, in `.gitignore`
- [x] Make a private test artifact from the Design System type, publish the built files and two existing previews (`Button`, `DashboardNav`) to it, and check them live; record the result against risk 1. Test artifact: <https://claude.ai/artifact/P7pcTVujEat1joUMhxKoCF>, kept for phase 2
- [x] Write the design system built from code record (`Proposed`) and add it to the decision README's list: [0032](../../../docs/decisions/0032-design-system-from-code.md)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Both previews render live in the test artifact with React 19 from `components/lib/`, or risk 1's fallback is in place and recorded.

## Phase 2: Keep the whole artifact in the repo ✅

> Sign-off: the user checks every component preview in the test artifact.

**Description:** The artifact's hand-written files move into `design-system/`, with the fonts, and the previews switch to the real props. Everything is checked in the private test artifact; the real artifact is untouched until phase 3. It goes over the ~15-file guideline because it copies a README and a preview for about 30 components; they are copies, not new code.

**Outside-in TDD checklist:**

- [x] Unit test `scripts/design-system/__tests__/theme-tokens.test.ts` (B6, B5 second half): parses `@theme` in `globals.css` and `design-system/tokens.json`; each colour, spacing, radius and stroke matches by name and value; `type.fonts` lists both font files and each is in `src/app/fonts/`, which the build copies them from
- [x] Extend the build suite (B2): a component folder with no bundled component fails the build

**To-do:**

- [x] At the phase's start, read the artifact's current `project/` files and copy them into `design-system/`: `README.md`, `tokens.json`, `components/<Comp>/README.md` and `preview.html` for each component, `components/Cover/preview.html`, `assets/Logos/README.md`; the logo upload stays in the artifact's asset store. Note the artifact's version, for phase 3's check. Copied 2026-12-14 from artifact version `1797170760-ee5b`, 66 files, each matching the artifact's sha256
- [x] Read ASSETS.md's font rules; the build copies the two `.woff2` files and their OFL files from `src/app/fonts/` into its `fonts/` (one copy in the repo, the user's call: a second copy in `design-system/fonts/` could drift from the site's), `tokens.json` lists them in `type.fonts`, and their ASSETS.md rows say the design-system artifact gets them
- [x] The build copies `design-system/` into its output next to the generated files
- [x] Rewrite each preview whose props differ from the real component's, so every preview renders with the built bundle. Tabs needed `TabPanel`, which its README documents, so the bundle exports it; OptionTiles' `var frames` was `window.frames`; TicketCard's `SegmentedControl` had no `value`; DashboardNav and OverflowMenu opened their menu through the old port's class names, and now open the real `<details>` after a `flushSync` render. The build suite renders every preview and fails on an error or an empty `#root`
- [x] Publish the full build to the test artifact and check every preview; then delete the test artifact with the user's go-ahead. Published 2026-12-14 as version `1797237404-0f58`; the user checked every preview

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Every preview renders live in the test artifact (B7), checked by the user.

## Phase 3: Publish from the build, and make it the way the artifact changes ✅

> Sign-off: the user accepts the decision record before this phase starts, and checks the real artifact's page after the first publish.

**Description:** The rules and skills that say to keep the artifact in step by hand now say to build and publish it. After this pull request merges, the new skill makes the first real publish: the hand-written port is replaced and the page turns read-only, at the same moment the rules change.

**To-do:**

- [x] Project skill `.claude/skills/sync-design-system/SKILL.md`: run `bun run design-system:build`, read the artifact's files, compare, publish only what changed, and the index last with `lastChange`, `"editing": "code"` and React's version from `package.json` in `libraries`; read back (B9). Only on `main` after a merge, or with the user's go-ahead
- [x] AGENTS.md, Design: replace "Keep the two in step" and "Publishing to the design system" with: change the code and `design-system/` in the same pull request; after it merges, run `sync-design-system`
- [x] `execute-plan`: step 4 (Shared UI or tokens; A change to how the UI looks) and Unattended runs (Sign-off; Resuming, step 4) point at `design-system/` and `sync-design-system` instead of publishing by hand; `docs/PRE_PR_REVIEW.md` (UI section) the same; `write-acceptance-criteria` reads the design system's READMEs from `design-system/` too
- [x] `docs/KNOWN_NON_ISSUES.md`: the artifact's page is read-only on purpose; and the QrSticker and TicketCard previews load `qrcode-generator` from jsDelivr on purpose: self-hosting ([0001](../../../docs/decisions/0001-self-host-everything.md)) covers the website, not the design-system artifact (the user's call, 2026-12-14)
- [x] After the merge, on `main`: check the artifact's version against the one phase 2 noted, and stop if it changed (risk 6); then run `sync-design-system`. Done 2026-12-14: the artifact was still at `1797170760-ee5b`; the first publish sent 43 files and the index, as version `1797240466-f0ba`. The catalogue then showed empty cards for `TabPanel`, `OverflowMenuLink` and `OverflowMenuButton`, parts with no folder of their own, so the bundle's header now lists only components with a folder, and a test names each part and the component that shows it

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] B7 and B8 on the real artifact's page, checked by the user.
- [x] `sync-design-system` run again on `main` with nothing changed publishes nothing (B9).

## Next step

None: every phase is done. After this pull request merges, run `sync-design-system` to publish the header without the parts' cards.
