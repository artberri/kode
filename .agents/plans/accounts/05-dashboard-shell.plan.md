<!-- Board: ./board.md -->

# Plan: Dashboard shell

**Issue:** #14 (epic #10)

## Goal

Give signed-in people a dashboard to find their way around: navigation to links, the bio page, stats and settings, an account menu with sign-out, and Basque empty states for the sections whose epics haven't arrived. It replaces the placeholder page.

## Behaviour

- **B1.** Every signed-in page shows the navigation with links, bio page, stats and settings, and marks the current section for assistive technology (`aria-current="page"`). — _proved by:_
- **B2.** The account menu shows the account's email and a sign-out button that posts. — _proved by:_
- **B3.** The links, bio page and stats sections each show an empty state in Basque saying what will be there; none links to a page that doesn't exist. — _proved by:_
- **B4.** The navigation works with the keyboard and on a phone-sized screen. — _proved by:_ a component test for the keyboard; the phone layout by hand at sign-off, since `happy-dom` has no layout
- **B5.** The shell's shared components appear in the design-system artifact with the same names, variants and tokens as in code. — _proved by:_ review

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

- **Paths on the app host:** `/` (links, the landing section), `/bio-orria`, `/estatistikak`, `/ezarpenak` (settings, built in plan 06; until then it shows an empty state too). Proposals: confirm against the artboards.
- **Shared components:** the ones the artboards need, probably a dashboard navigation and an empty state, in `src/shared/ui/` and the design system under the same names.
- **Copy:** `dashboard_nav_…`, `dashboard_empty_…`; the placeholder's messages go when the placeholder does.

### Dependencies

- Plan 03.
- **The user's dashboard artboards**: phase 1 waits for them.

## Open questions and risks

| #   | Question or risk                 | Source   | Affects | Status |
| --- | -------------------------------- | -------- | ------- | ------ |
| 1   | The section paths are proposals. | Planning | Phase 1 | Open   |

## Phase 1: Build the shell

> Design: the dashboard shell artboard (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the shell matches the artboard, and the design-system artifact shows its new components.

**Description:** The navigation and account menu around every signed-in page, with the new shared components mirrored to the design system.

**Outside-in TDD checklist:**

- [ ] Component test (B1, B4): the navigation, by role: its links, the current one, keyboard focus
- [ ] Component test (B2): the account menu: the email, the sign-out form

**To-do:**

- [ ] Read the artboard and the design-system READMEs; list the new components and tokens
- [ ] The new components in `src/shared/ui/`, each with its test
- [ ] The shell in the signed-in layout; move sign-out from the placeholder into the account menu
- [ ] The `dashboard_nav_…` copy, confirmed with the user
- [ ] Publish the new components to the design system (`README.md`, `preview.html`, `bundle.js`, `bundle.css`, `index.d.ts`, `lastChange`) and read them back

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] On a 375 px wide screen the navigation is usable.

## Phase 2: Show empty sections

> Design: the empty-state artboards (to be drawn by the user) in <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the empty states and their Basque copy.

**Description:** The links, bio page, stats and (until plan 06) settings pages, each with its empty state; the placeholder page and its messages go.

**Outside-in TDD checklist:**

- [ ] Component test (B3): each section's page shows its empty state and no link to a missing page

**To-do:**

- [ ] The four section pages under `src/app/dashboard/`
- [ ] The `dashboard_empty_…` copy, confirmed with the user; remove `dashboard_placeholder_title` and `dashboard_placeholder_lead` and update [src/app/dashboard/page.test.tsx](../../../src/app/dashboard/page.test.tsx)
- [ ] Close #14 in the commit that finishes this plan (`Closes #14`)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).

## Next step

Phase 1, once the artboards exist: the shell. Run `/execute-plan .agents/plans/accounts`.
