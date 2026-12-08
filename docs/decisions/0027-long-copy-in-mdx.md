# 0027: Keep long documents in MDX, one file per language

**Status:** Proposed

## Context

The Copy rules in `AGENTS.md` put every user-facing text in `messages/eu.json`, one message per sentence, so that another language can reorder its words and the code calls each message when it renders. That suits interface copy: labels, buttons, errors, short leads.

The terms (`/baldintzak`) and the privacy policy (`/pribatutasuna`) are documents of about a hundred paragraphs, with headings, lists, a table and links inside sentences. As messages they would add well over a hundred keys, split every paragraph with a link or bold text into several messages, and be readable only by following keys through the JSON. Their wording is reviewed as a whole, and a change to them is a legal change whose diff should read as text.

## Decision

A long document's body is an MDX file per language beside its route (`src/app/baldintzak/terms.eu.mdx`, `src/app/pribatutasuna/privacy.eu.mdx`), which the page imports. The file holds the whole text, including its title, its "last updated" line and its table of contents. The page's metadata (title, description) and any copy around the document stay in `messages/eu.json`.

MDX is compiled by `@next/mdx`, with `remark-gfm` for tables and `rehype-slug` for the headings' ids, given by name because Turbopack takes plugins only as strings. `src/mdx-components.tsx` maps the Markdown elements to the site's styles. Vitest compiles the same files with `@mdx-js/rollup`, so tests render what the app renders.

## Consequences

- A document reads, diffs and gets reviewed as text, and another language is another file (`terms.es.mdx`) chosen by the request's language.
- It is an exception to the Copy rules: a document's sentences aren't separate messages, so its translation is a translated file, not translated keys.
- Four packages join the build (`@next/mdx`, `@mdx-js/loader`, `@mdx-js/react`, and `@mdx-js/rollup` for tests), with `@next/mdx` pinned to the Next.js version.
- The heading ids come from the heading text, so renaming a heading changes its anchor; the pages' tests check that the table of contents still matches the headings.
- It stops holding for text that is interface copy, however long: a lead, an empty state or an email stays in messages.
