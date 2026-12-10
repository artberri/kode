<!-- Board: ./board.md -->

# Plan: Copy review

**Issue:** #15 (epic)

## Goal

The user reads every Basque text E2 added, on the real pages, and changes what doesn't sound right. Claude wrote them while building; this is where a person who speaks Basque decides.

## Behaviour

- **B1.** Every message E2 added or changed in `messages/eu.json` is listed for the user, grouped by page, with a screenshot of where it appears. — _proved by:_ manual: the review is the user's
- **B2.** The user's changes land in `messages/eu.json` (and the privacy policy and terms MDX, if they change them), and the checks still pass. — _proved by:_ manual, then `bun run qa`
- **B3.** The glossary's Basque names (_Laburdura_, _Helbide laburra_, _Helburua_, _Kanpaina_, _Iturria_, _Bidea_, _Blokeatuta_, _Etenda_, _Salaketa_) match the copy after the review. — _proved by:_ manual

## Context

### Sources

- [brief.md](brief.md) (Copy). [AGENTS.md](../../../AGENTS.md), Copy. The Librezale and Bulegotika references the user uses.

### Key files

| Area     | Files                                                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Copy     | [messages/eu.json](../../../messages/eu.json) (`dashboard_links_…`, `dashboard_qr_codes_…`, `dashboard_nav_…`, `paused_link_…`, `blocked_link_…`, `report_…`), the MDX of the privacy policy and terms |
| Glossary | [docs/GLOSSARY.md](../../../docs/GLOSSARY.md)                                                                                                                                                          |

## Open questions and risks

| #   | Question or risk                                        | Source   | Affects | Status                               |
| --- | ------------------------------------------------------- | -------- | ------- | ------------------------------------ |
| 1   | "Bidea" for `utm_medium` is the least sure translation. | Planning | Phase 1 | Open: the user decides in the review |

## Phase 1: Review every text of short links

**Description:** List the copy with its screenshots, apply the user's changes, and close the epic.

**To-do:**

- [ ] `git diff <E2's first commit>^ -- messages/eu.json` to list every new or changed key; screenshots of every E2 page with `run-app` at 390 px and 1440 px
- [ ] Give the user the list and the screenshots; apply their changes
- [ ] Update the glossary's Basque names if they changed
- [ ] The finishing commit's body ends with `Closes #15`

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] The user has approved every page.

## Next step

Phase 1: list the copy and its screenshots. Run `/execute-plan .agents/plans/short-links`.
