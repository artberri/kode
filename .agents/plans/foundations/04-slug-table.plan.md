<!-- Board: ./board.md -->

# Plan: Slug table and reserved words

**Issue:** #8 (epic #1)

## Goal

Add the slug table that maps each site page to its slug in every language, and compute the reserved words from it and the fixed lists in `URLS.md`, so no username can take a site page's address or a system path. The deploy-time check against existing usernames comes with #28, which brings `bio_pages`.

## Behaviour

- **B1.** Every slug of every site page, in every language (`eu`, `es`, `en`), is a reserved word. — _proved by:_ `src/shared/routing/reserved-words.test.ts`, "reserves every slug of every site page in every language"
- **B2.** The audience page's alternate slugs (`zuretzat`, `erabilerak`) are reserved. — _proved by:_ `src/shared/routing/reserved-words.test.ts`, "reserves the audience page slug %s, alternates included"
- **B3.** The language codes (`eu es en fr`), the system words and prefixes, `kode` and `kodeeus`, and the words reserved for later in `URLS.md` are reserved, and so are `dashboard`, `panela`, `arbela` and `fonts`. — _proved by:_ `src/shared/routing/reserved-words.test.ts`, "reserves %s"
- **B4.** A name in none of those lists isn't reserved. — _proved by:_ `src/shared/routing/reserved-words.test.ts`, "leaves %j free"
- **B5.** The check ignores case and surrounding spaces: `Prezioak` and `prezioak` are reserved. — _proved by:_ `src/shared/routing/reserved-words.test.ts`, "ignores case and surrounding spaces in %j"
- **B6.** No two site pages share a slug in the same language, and every slug other than the home page's empty one uses only `a-z`, `0-9` and single inner hyphens. — _proved by:_ `src/shared/routing/pages.test.ts`, "gives no two site pages the same slug in %s", "leaves only the home page's slug empty" and "writes every other slug with a-z, 0-9 and single inner hyphens"
- **B7.** Every top-level name in `public/` and every top-level route folder in `src/app/` that a username could take is reserved (today `fonts` and `dashboard`). Names a username can't take are skipped: route groups `(x)`, private folders `_x`, dynamic segments `[x]`, and names with a dot. — _proved by:_ `src/shared/routing/reserved-words.integration.test.ts`, "reserves every top-level name in public/ a username could take" and "reserves every top-level route folder in src/app/ a username could take"

## Context

### Sources

- [brief.md](brief.md): decisions 7 and 13.
- [docs/URLS.md](../../../docs/URLS.md): Reserved words, Slug table (the sketch of `pages`), Usernames.

### Key files

| Area | Files                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New  | `src/shared/routing/pages.ts`, `src/shared/routing/reserved-words.ts`, their unit tests, and `reserved-words.integration.test.ts` (reads `public/` and `src/app/`) |
| Docs | [docs/URLS.md](../../../docs/URLS.md), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/GLOSSARY.md](../../../docs/GLOSSARY.md)                        |

If plan 01 has landed, `src/shared/routing/hosts.ts` already exists next to these.

### Terms

- **Site page** (new): a page of KODE's own website (home, features, how to use it, legal pages, the QR generator), as opposed to a bio page; each has an `id` and a slug per language, its path segment there (`prezioak`, `precios`, `pricing`). Code: `pages` (`src/shared/routing/pages.ts`). Basque: none (never shown). Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Reserved word** (new): a name no username can take, because a site page, a language, a system path or a planned path uses it, computed from the slug table and fixed lists, never kept by hand. Code: the list and `isReservedWord` (`src/shared/routing/reserved-words.ts`). Basque: _Hitz erreserbatua_. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **`pages`:** the table from the `URLS.md` sketch (`id`, `eu`, `es`, `en`), `as const`, with the alternates for `for` reserved but not served.
- **Reserved words:** a read-only set built when the module loads, and `isReservedWord(name)`. Usernames are `a-z`, `0-9` and `-`, stored lowercase (`URLS.md`); #28 adds the username rules and the deploy check.

## Phase 1: Add the slug table and the reserved words

> Skills: none

**Description:** Adds the two modules, their unit tests and the docs. Nothing reads them yet; #28 (claim username) and #44, #46 (site pages, sitemap) do.

**Outside-in TDD checklist:**

- [x] Unit test (B1, B2, B3, B4, B5): `isReservedWord` against slugs in each language, each fixed list, the alternates, mixed case and spaces, and unreserved names
- [x] Unit test (B6): the slug table has no duplicate slug per language and every slug fits the character rules
- [x] Integration test (B7), `src/shared/routing/reserved-words.integration.test.ts`: reads the top-level entries of `public/` and `src/app/` and checks each one a username could take is reserved

**To-do:**

- [x] `src/shared/routing/pages.ts` with the pages and slugs from `URLS.md`
- [x] `src/shared/routing/reserved-words.ts`: the fixed lists from `URLS.md`, plus `arbela` and `fonts`; the set computed from them and `pages`; `isReservedWord`
- [ ] `docs/URLS.md`: the reserved list includes `arbela` and `fonts`, says top-level `public/` and `src/app/` names must be reserved (the integration test enforces it), and is computed in `src/shared/routing/reserved-words.ts`; the check that stops a deploy on a collision with an existing username comes with #28
- [ ] `docs/ARCHITECTURE.md`: no `reserved_words` table, if plan 03 hasn't already removed it
- [ ] Write **Site page** and **Reserved word** to `docs/GLOSSARY.md` (confirm _Hitz erreserbatua_ first)

**Verify:**

- [ ] `bun run qa` passes with zero warnings.

## Next step

Phase 1: write the reserved words and the slug table into `docs/URLS.md` and `docs/GLOSSARY.md`, then run `bun run qa`. Run `/execute-plan .agents/plans/foundations`.
