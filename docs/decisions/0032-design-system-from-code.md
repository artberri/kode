# 0032: Build the design-system artifact from the code

**Status:** Proposed

## Context

The design-system artifact (AGENTS.md, Design) is where Claude Design reads KODE's tokens and components: its pages render them from `window.Kode`, which the artifact's `components/bundle.js` defines. Until now that bundle, its `bundle.css` and its `index.d.ts` were a hand-written port of `src/shared/ui` in plain JavaScript and CSS, kept in step by hand and published from a Claude Code session.

The two copies drifted. In plan 06's first phase, `PasteField`, `CopyButton`, `OverflowMenu` and the Gehiago list were ported by hand, one change went into both copies twice, and a bug the review found on #130 had to be fixed in both. Nothing checked that the port matched the components, and a change to the artifact was never reviewed in a pull request.

The artifact's format takes a built bundle: one classic script that reads `window.React` and `window.ReactDOM` and assigns `window.<Namespace>`, a stylesheet, declarations, and the runtime libraries in `components/lib/`. It names only React 18, which it can load from a CDN; React 19 ships no UMD build, and the app runs React 19.

Storybook was considered: it would show the components, but Claude Design reads `window.Kode`, which Storybook doesn't produce, and it would bring a large dependency tree to keep working with this Next.js, Tailwind v4 and Paraglide.

## Decision

- **The artifact's components are built from `src/shared/ui`, never written by hand.** `bun run design-system:build` bundles the components `design-system/entry.ts` lists into `components/bundle.js` (esbuild, one IIFE assigning `window.Kode`), compiles their Tailwind classes with the site's `@theme` into `components/bundle.css`, merges their declarations into `components/index.d.ts`, and writes everything to `.design-system/`, which is gitignored.
- **The artifact runs the app's React.** The build bundles the installed `react` and `react-dom` into `components/lib/react.js` and `react-dom.js`, which the artifact's index lists as its libraries at `package.json`'s version. If the artifact's page can't load them, the bundle carries React inside itself instead.
- **A test proves the bundle matches the source.** `scripts/design-system/__tests__/build.integration.test.ts` loads the built files into a DOM, renders every component from `window.Kode` and compares its markup with the source component's, and checks the format's limits. Every exported component needs props in its table, which the type check enforces.
- **The rest of the artifact lives in `design-system/` too**: the brand book, `tokens.json`, the fonts, and each component's README and preview, copied into the build as they are. A test keeps `tokens.json` in step with `@theme`.
- **The artifact changes only through the repo.** A change to a shared component, a token or the artifact's files goes into `src/shared/ui`, `globals.css` or `design-system/` in a pull request. After it merges, a Claude Code session builds on `main` and publishes what changed. The artifact's page is read-only (`"editing": "code"`).

## Alternatives considered

- **Keep the hand-written port.** No tooling, but every shared component is written twice and nothing catches drift.
- **Storybook.** Shows the real components, but doesn't feed `window.Kode`, so Claude Design couldn't design with them, and it adds a large dependency tree.
- **React 18 from the artifact's CDN.** No React files to build, but the components would run on a React the app doesn't use: `useFormStatus` and other React 19 APIs would break.
- **Publish from CI.** Keeps the artifact in step without a person, but CI has no Artifact tool.

## Consequences

- The artifact shows what ships: a component's look and Basque copy come from the same source as the site's.
- Every change to the artifact is reviewed in a pull request; nobody can edit it on its page, and an edit made there before the switch is lost unless it is copied into `design-system/` first.
- The artifact lags `main` until someone runs the publish after a merge.
- A new shared component needs a line in `design-system/entry.ts`, an entry in the test's props table, a README and a preview.
- The build depends on esbuild, the Tailwind CLI and `tsc`; a React upgrade updates the library files on the next build.
- If the artifact's format stops accepting React 19 libraries, the bundle carries React inside itself, as the Decision says.
