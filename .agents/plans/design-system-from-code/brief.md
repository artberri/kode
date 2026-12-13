<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: Build the design-system artifact from the code

## Description

The design-system artifact's components (`components/bundle.js`, `bundle.css`, `index.d.ts`) are a hand-written copy of `src/shared/ui`, in plain JavaScript and plain CSS. Every shared component is written twice and drifts: in plan 06 phase 1, `PasteField`, `CopyButton`, `OverflowMenu` and the Gehiago list were ported by hand, the `https://` chip change went into both copies twice, and the scrim bug the OCR review found on #130 existed in both. Build those files from the real components instead, and keep the rest of the artifact (brand book, tokens, component READMEs and previews) in the repo too, so the whole artifact comes from git and is reviewed in pull requests. The artifact's page becomes read-only (`"editing": "code"`).

Storybook was considered and set aside: Claude Design designs pages with the artifact's `window.Kode` components, which Storybook doesn't feed, and it would add a large dependency tree to keep working with this Next.js, Tailwind v4 and Paraglide.

## Sources

- Design-system artifact: <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>. Its `SKILL.md` and `artifact-type/reference/format.md` (the file shapes, caps and `components/lib/` libraries) and `artifact-type/reference/from-code.md` (the "Built" route and `"editing": "code"`), read with the Artifact tool.
- AGENTS.md, Design: the "Keep the two in step" and "Publishing to the design system" rules this replaces.
- PR #130: the OCR finding on the Gehiago scrim, fixed in both copies.

## Context

Decisions taken while planning (2026-12-13):

- Bring the READMEs, previews, `tokens.json` and the brand book into the repo, not only the bundle.
- `tokens.json` stays hand-written, for its usage notes; a test catches drift from `@theme` in `src/app/globals.css`.
- Publish after the pull request merges, so the artifact never shows unmerged code. A Claude Code session publishes: CI has no Artifact tool.
- No glossary terms: nothing here is a domain concept.
