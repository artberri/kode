<!-- Board: ./board.md -->

# Plan: Dashboard shell

**Issue:** #14 (epic #10)

## Goal

Give signed-in people a dashboard to find their way around: navigation to links, the bio page, stats and settings, a page switcher for the account's bio pages, sign-out, and Basque empty states for the sections whose epics haven't arrived. It replaces the placeholder page.

## Behaviour

- **B1.** Every signed-in page shows the navigation with links, bio page, stats and settings, and marks the current section for assistive technology (`aria-current="page"`). — _proved by:_ `src/shared/ui/__tests__/dashboard-nav.test.tsx`, "links to every section, in order, in a navigation named for the dashboard" and "marks the current section, and only that one, for assistive technology"
- **B2.** The page switcher lists the account's bio pages (up to 3; none until bio pages exist) with the current one marked, and offers a new page only below the limit; sign-out is a button that posts, at the foot of the sidebar, or in the switcher's sheet on a phone. — _proved by:_ `src/shared/ui/__tests__/page-switcher.test.tsx`, "opens to list the pages, marking the current one, and a new page", "offers no new page at the limit" and "offers only a disabled new page to an account with no page yet"; `sign-out-form.test.tsx` for both appearances
- **B3.** Hasiera, Editorea, Estatistikak and Ezarpenak each have a page that shows only its heading until its epic fills it (no empty-state copy: nobody sees the dashboard before the MVP is done); none links to a page that doesn't exist. — _proved by:_ `src/app/dashboard/(signed-in)/__tests__/section-pages.test.tsx`, "shows only its heading, and links nowhere"
- **B4.** The navigation works with the keyboard and on a phone-sized screen. — _proved by:_ `src/shared/ui/__tests__/dashboard-nav.test.tsx`, "reaches every section with the Tab key, in order", and `src/shared/ui/__tests__/page-switcher.test.tsx`, "closes with Escape and gives the focus back to its button" and "closes on a tap on the dimmed page behind it"; the phone layout in the 390 px screenshots the user signed off on 2026-12-07
- **B5.** The shell's shared components appear in the design-system artifact with the same names, variants and tokens as in code. — _proved by:_ review; published 2026-12-07 and read back

## Context

### Sources

- [brief.md](brief.md) (Design), [03-sign-in-pages.plan.md](03-sign-in-pages.plan.md) (the guard and sign-out it builds on).
- Design system: <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>: read `project/README.md` and each component's `README.md` before building; publishing steps in [AGENTS.md](../../../AGENTS.md) (Design).
- Page designs: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>, the dashboard artboards the user draws.

### Key files

| Area      | Files                                                                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard | [src/app/dashboard/page.tsx](../../../src/app/dashboard/page.tsx) (placeholder: `dashboard_placeholder_title`, `dashboard_placeholder_lead`), the signed-in layout from plan 03 |
| Shared UI | [src/shared/ui/](../../../src/shared/ui/) (`Logo`, `Icon`, `Button`, `Tag`), [src/app/globals.css](../../../src/app/globals.css) (`@theme` tokens)                              |
| Glossary  | [docs/GLOSSARY.md](../../../docs/GLOSSARY.md) (Dashboard: _Arbela_)                                                                                                             |

### Contracts

- **Paths on the app host:** `/` (Hasiera), `/editorea` (the bio page editor), `/estatistikak`, `/ezarpenak` (settings, built in plan 06). Short links get a section of their own later, with their epic.
- **Shared components:** `DashboardNav` (a sidebar on a desktop, a bottom tab bar on a phone) , `PageSwitcher` and `OpenPageLink` (the current page, to open in a new tab; shown once bio pages exist), in `src/shared/ui/` and the design system under the same names; new icons `home`, `pencil`, `chart`, `settings`, `logout`, `selector` and `external-link` from Tabler's outline set.
- **Copy:** `dashboard_nav_…`, `dashboard_empty_…`; the placeholder's messages go when the placeholder does.

### Dependencies

- Plan 03.
- **The dashboard artboards** ("Arbela · 1" and "Arbela · 2" on the page-designs canvas), drawn 2026-12-07 from the link.bio and Linktree references and approved by the user.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                  | Source           | Affects     | Status                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------- | ---------------------------------------------------------------------------- |
| 1   | The section paths are proposals.                                                                                                                                                                  | Planning         | Phase 1     | Resolved: `/`, `/editorea`, `/estatistikak`, `/ezarpenak` (user, 2026-12-07) |
| 2   | Empty states: the user chose to leave the section pages empty until the MVP is done, so phase 2's empty states are dropped and its pages fold into phase 1.                                       | User, 2026-12-07 | Phases 1, 2 | Resolved                                                                     |
| 3   | The account menu gives way to a page switcher (an account has up to 3 bio pages, recorded in `docs/MVP.md`), "Ireki orria" and sign-out at the foot of the sidebar; the email moves to Ezarpenak. | User, 2026-12-07 | Phase 1     | Resolved: artboards redrawn, code follows                                    |

## Phase 1: Build the shell ✅

> Design: the "Arbela · 1" artboards (ArbelaHasiera, ArbelaKontuMenua, ArbelaMugikorra, ArbelaMugikorraMenua) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the shell matches the artboard, and the design-system artifact shows its new components.

**Description:** The navigation, page switcher and sign-out around every signed-in page, with the new shared components mirrored to the design system.

**Outside-in TDD checklist:**

- [x] Component test (B1, B4): the navigation, by role: its links, the current one, keyboard focus
- [x] Component test (B2): the account menu: the email, the sign-out form
- [x] Component test (B3): each section page shows its heading and no link

**To-do:**

- [x] Read the artboard and the design-system READMEs; list the new components and tokens: `DashboardNav`, `AccountMenu`, five icons; no new tokens
- [x] The new components in `src/shared/ui/`, each with its test
- [x] The shell in the signed-in layout; move sign-out from the placeholder into the account menu
- [x] The four section pages (`/`, `/editorea`, `/estatistikak`, `/ezarpenak`), each with only its heading; the placeholder page and its messages go, and [src/app/dashboard/page.test.tsx](../../../src/app/dashboard/page.test.tsx) follows
- [x] Close #14 in the commit that finishes this plan (`Closes #14`)
- [x] The `dashboard_nav_…` copy, confirmed with the user
- [x] Publish the new components to the design system (`README.md`, `preview.html`, `bundle.js`, `bundle.css`, `index.d.ts`, `lastChange`) and read them back

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] On a 375 px wide screen the navigation is usable.

## Phase 2: Show empty sections (dropped)

Folded into phase 1 on 2026-12-07: the user chose to leave the section pages empty until the MVP is done (open question 2), so there are no empty states to build.

## Next step

The plan is done: phase 1 is ✅ and phase 2 was dropped. Next on the board: `06-settings-and-export.plan.md`.
