<!-- Board: ./board.md -->

# Plan: Links in the dashboard

**Issue:** #17 (epic #15)

## Goal

The dashboard's link tool, on the design drafted while planning: two new sections, Laburdurak and QR kodeak, the list with its empty state and paste field, the full form with a chosen code, a link's page with its tabs, pausing and deleting. The parts that wait for E3 (QR designs) and E5 (stats) show as "laster" and do nothing.

## Behaviour

- **B1.** The desktop side menu lists Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak and Ezarpenak; on mobile the bottom bar has Hasiera, Editorea, Estatistikak, Ezarpenak and "Gehiago", which opens a list with Laburdurak and QR kodeak; "Gehiago" looks selected while one of them is the current page. — _proved by:_ `dashboard-nav.test.tsx`, "lists every section in order in the sidebar, where they all fit", "keeps them out of the phone's bar, whose fifth button, Gehiago, lists them" and "makes Gehiago look selected while one of its sections is the current page"; `section-nav.test.tsx`, "lists Hasiera, Editorea, Laburdurak, Estatistikak and Ezarpenak in the sidebar" and "marks Laburdurak, and Gehiago with it, on the links pages"; `section-nav.test.tsx`, "lists Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak and Ezarpenak in the sidebar", "puts Laburdurak and QR kodeak under Gehiago on phones" and "marks QR kodeak, and Gehiago with it, on the QR codes page"
- **B2.** With no links, Laburdurak shows only a large paste field and a link to the full form; with links, the field shrinks to a bar above a search box and the list. — _proved by:_ `links-view.test.tsx`, "shows only a large paste field under its heading, and no list or search" and "puts the paste bar above a search box and the cards, counted"
- **B3.** Pasting a destination and pressing "Laburtu" creates a link with a random code and opens its page (in phase 1, which has no link page yet: goes back to the list, which names the new link); an invalid destination stays in the field with its error. — _proved by:_ `link-list-handlers.acceptance.test.ts`, "creates the account's link under a random code and opens its page" and "says the destination is %s and keeps what was typed"
- **B4.** Each card shows the title, or the destination's host when there is none; `kode.eus/k/<code>`; the destination, cut short with the whole address on hover; Aktibo or Etenda; the date; Kopiatu; and a "…" menu. — _proved by:_ `short-link-card.test.tsx`, "shows the title, the short address, the destination, the status and the date", "cuts the destination short, with the whole address on hover", "names the link by its destination's host when it has no title" and "says a paused link is paused" (the date in figures, as the settings page writes it); "says the clicks are coming soon, rather than count none"
- **B5.** The title opens the link's page; the QR thumbnail opens its QR tab; Kopiatu copies `https://kode.eus/k/<code>` and reads "Kopiatuta" with a check for two seconds, announced to screen readers through `aria-live`, with focus staying on the button. — _proved by:_ `copy-button.test.tsx`, "copies the text, reads Kopiatuta, says so to screen readers and keeps focus" and "reads Kopiatu again a couple of seconds later"; `short-link-card.test.tsx`, "copies the short link's whole address" and "opens the link's QR tab from its thumbnail and its menu" (the title link in phase 2)
- **B6.** The "…" menu, a `<details>` that works without JavaScript and opens and closes from the keyboard (with JavaScript, Escape closes it and returns focus to its button), has Ireki (the short link, in a new tab), Editatu, QR kodea, Eten or Aktibatu (posts at once and returns to the list) and Ezabatu… (the confirmation page). — _proved by:_ `overflow-menu.test.tsx`, "is a closed <details>, so its button opens it without JavaScript" and "opens with a press, and Escape closes it and returns focus to its button"; `short-link-card.test.tsx`, "opens the short link in a new tab from its menu", "pauses an active link from its menu, with a form that names its code" and "resumes a paused link from its menu", "edits and deletes the link from its menu, on its pages" and "opens the link's page from its title"; `link-list-handlers.acceptance.test.ts`, "pauses the account's link and goes back to the list"; `short-link-card.test.tsx`, "opens the link's QR tab from its thumbnail and its menu"
- **B7.** The list shows 50 links, newest first, with "Hurrengoa" to the next 50; the search keeps the links whose title, destination or code contains the text. — _proved by:_ `links-view.test.tsx`, "links Hurrengoa to the next 50, keeping the search", "has no Hurrengoa on the last page", "searches with a plain GET form, keeping what was searched" and "says so when the search matches nothing, keeping the search box"; `list-short-links.acceptance.test.ts` (plan 03) for the paging and matching
- **B8.** The full form (`/laburdurak/berria`) has the destination, "Helbide laburra" with `kode.eus/k/` in front and a random code already in it, an optional title and, folded under "Kanpaina", the three UTM fields; every error from `CreateShortLink` shows under its field, in Basque, keeping what was typed. — _proved by:_ `short-link-form.test.tsx`, "has the destination, a proposed code after kode.eus/k/, an optional title and a folded campaign", "posts every field, and the code it proposed", "shows %o under its field, keeping what was typed" and "opens the campaign when one of its fields was refused"; `link-page-handlers.acceptance.test.ts`, "refuses the %s as %s, and gives back everything typed" and "says a code another link holds is taken"; `propose-short-link-code.acceptance.test.ts`
- **B9.** A link's page (`/laburdurak/<code>`) shows the short address, the destination, Kopiatu, Ireki, its status as a pill (Aktibo or Etenda) and the QR sticker, and three tabs as links: Laburdura, QR kodea, Estatistikak. Laburdura has the edit form, with the note that changing the destination changes where the short link and its QR code lead, and the Egoera card, as wide as the form, with the Aktibo switch and delete. The switch is the page's only one: it turns at once, the pill with it, and the page stays put. — _proved by:_ `short-link-header.test.tsx`, "shows the short address as the page's heading, under the link's name, and where it leads", "copies the short link, and opens it in a new tab", "says whether the link is active" and "says a paused link is paused"; `link-status-switch.test.tsx`, "turns off, and the pill says Etenda, as soon as it is pressed, before the action answers", "stays off, on this page, once the link is paused, and resumes on the next press", "turns back on when the change is refused", "loads the page the action says when the link is gone" and "ignores a second press while the first still posts"; `section-tabs.test.tsx`; `short-link-form.test.tsx`, "says that changing the destination changes where the short link and its QR code lead"; `link-status-group.test.tsx`; `link-page-handlers.acceptance.test.ts`, "changes where the account's link leads, its title and campaign, and says it saved"; `link-list-handlers.acceptance.test.ts`, "goes back to the link's page when it was paused or resumed there"; `short-link-tabs.test.tsx`, "links the link's three pages, marking Laburdura on its own" and "marks $name on its page"; `short-link-header.test.tsx`, "opens the QR tab from its QR thumbnail, which is coming soon" (in E2 the QR sticker is a "laster" thumbnail)
- **B10.** Deleting goes through `/laburdurak/<code>/ezabatu`, which lists what is lost, offers to pause instead and deletes only on "Ezabatu betiko"; then the list says the link was deleted. — _proved by:_ `delete-link-view.test.tsx`, "asks, naming the link, and lists what is lost", "offers to pause the link instead, on its page" and "deletes only on Ezabatu betiko, posting the link's code"; `link-page-handlers.acceptance.test.ts`, "deletes the account's link and goes back to the list, which says so"; `links-view.test.tsx`, "says a link was just deleted"
- **B11.** Another account's code, or an unknown one, gives the 404 page on every link page, the same as an unknown code. — _proved by:_ `link-page-handlers.acceptance.test.ts`, "sends another account's link, or an unknown code, to the page that isn't found" and "goes back to the list, deleting nothing, for another account's link"; the pages read the link through `ownedLink`, which calls `notFound()` for both (`get-short-link.acceptance.test.ts`, plan 03)
- **B15.** Any page not found on `kode.eus` or `app.kode.eus` shows one Basque 404 page, without the dashboard's shell: the KODE wordmark, the sad QR sticker between two 4s, "Eskatutako orrialdea ez da aurkitu", a line naming the possible reasons and a single "Joan hasierara" link, and answers `404`. — _proved by:_ `not-found.test.tsx`, "says the page wasn't found, and why it may be" and "has one way out, to the home page, and no navigation"; the `404` checked by hand on `bun run dev`, on both hosts
- **B12.** In E2, the QR kodea and Estatistikak tabs, the QR kodeak section, the QR thumbnail's image and the click count show a "laster" state that does nothing; the QR kodeak section links to the free QR generator. — _proved by:_ `soon-panel.test.tsx`, "says what is coming, marked as coming soon" and "has no control, so nothing in it seems to work"; `link-soon-views.test.tsx`, "says what is coming, and has nothing to press in its place"; `qr-kodeak/__tests__/page.test.tsx`, "says QR codes you can change are coming soon" and "sends a person who needs a QR code today to the free generator"; `short-link-card.test.tsx`, "says the clicks are coming soon, rather than count none"; `short-link-header.test.tsx`, "opens the QR tab from its QR thumbnail, which is coming soon"
- **B13.** Every form posts to a Server Action that checks the session and the `Origin`, and works without JavaScript. — _proved by:_ `link-list-handlers.acceptance.test.ts`, "refuses a post from %s, and creates nothing" and "refuses a post from another site, and changes nothing"; `link-page-handlers.acceptance.test.ts`, "refuses a post from another site, and creates nothing", "… and changes nothing" and "… and deletes nothing" (the `Origin`; the action reads the session with `signedInSession()` before its handler)
- **B14.** Every page and component works at 390 px and at 1440 px. — _proved by:_ manual, screenshots in the pull request

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Dashboard, Codes).
- Design: page designs canvas <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>, rows "Laburdurak · 1", "Laburdurak · 2", "QR kodeak eta orri publikoa", "Laburdurak · mugikorra", and their notes. Design system <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>: `project/README.md` and the READMEs of `DashboardNav`, `UrlField`, `TextField`, `Disclosure`, `Switch`, `Button`, `Notice`, `QrSticker`.
- [0004](../../../docs/decisions/0004-dashboard-on-subdomain.md), [0008](../../../docs/decisions/0008-app-subdomain-same-app.md) (the `Origin` check), [FOOTGUNS.md](../../../docs/FOOTGUNS.md) (a Server Action's `redirect()` on the app host).

### Key files

| Area            | Files                                                                                                                                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav             | [src/app/dashboard/(signed-in)/section-nav.tsx](<../../../src/app/dashboard/(signed-in)/section-nav.tsx>), [src/shared/ui/dashboard-nav.tsx](../../../src/shared/ui/dashboard-nav.tsx)                                                                                                       |
| Pages to follow | `src/app/dashboard/(signed-in)/ezarpenak/`, [src/app/dashboard/settings-actions.ts](../../../src/app/dashboard/settings-actions.ts), [src/app/dashboard/(signed-in)/session.ts](<../../../src/app/dashboard/(signed-in)/session.ts>) (`signedInSession`), `src/accounts/infrastructure/web/` |
| Shared UI       | `src/shared/ui/` (`url-field.tsx`, `text-field.tsx`, `disclosure.tsx`, `switch.tsx`, `button.tsx`, `submit-button.tsx`, `notice.tsx`, `qr-sticker.tsx`, `icon.tsx`)                                                                                                                          |
| Copy            | [messages/eu.json](../../../messages/eu.json) (`dashboard_links_…`, `dashboard_qr_codes_…`, `dashboard_nav_…`)                                                                                                                                                                               |

### Terms

- **Dashboard** (updated): its sections are Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak and Ezarpenak; on phones the last button, "Gehiago", holds the tools that don't fit. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **Routes** (app host, under `src/app/dashboard/(signed-in)/`): `laburdurak/` (list or empty), `laburdurak/berria/`, `laburdurak/[code]/` (Laburdura tab), `laburdurak/[code]/qr/`, `laburdurak/[code]/estatistikak/`, `laburdurak/[code]/ezabatu/`, `qr-kodeak/`. All `noindex`. The dynamic segment is an identifier, so English (`[code]`); the address stays `/laburdurak/abc234`. And `src/app/not-found.tsx`, the 404 for both hosts.
- **Server Actions** in `src/app/dashboard/short-link-actions.ts`, over handlers in `src/short-links/infrastructure/web/` that take plain cookie and header interfaces, as the accounts handlers do.
- **New shared components** (`src/shared/ui/` and the design system, same names): `PasteField`, `CopyButton`, `SectionTabs` (page links with `aria-current`, unlike `Tabs`), `OverflowMenu`. Slice components in `src/short-links/infrastructure/ui/`: `ShortLinkCard`, `ShortLinkHeader`, `ShortLinkForm`, `SoonPanel`.
- **`DashboardNav`:** six desktop items; on mobile at most five buttons, the fifth "Gehiago" opening a list. Its design-system README says so.
- **CSP:** unchanged: no new origin; copying uses `navigator.clipboard`.

### Dependencies

- Plan 03: the use cases. Plan 05: links can be opened for real (not required by the tests).

## Open questions and risks

| #   | Question or risk                                                                                                                                                                     | Source   | Affects    | Status                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Texts are drafts.                                                                                                                                                                    | Planning | Phases 1–3 | Resolved: written by Claude, reviewed by the user in plan 10                                                                                                                                                                                                                                                                                       |
| 2   | Phase 2 may pass 15 files: four routes, their actions and handlers, three slice components and the form. They ship together because the form, the page and its actions are one flow. | Planning | Phase 2    | Resolved: accepted                                                                                                                                                                                                                                                                                                                                 |
| 3   | No `not-found.tsx` exists, so Next.js's default 404 shows, in English.                                                                                                               | Audit    | Phase 2    | Resolved: a root `not-found.tsx` on the `ArbelaEzDago` artboard (B15)                                                                                                                                                                                                                                                                              |
| 4   | Phase 1 merges and deploys before the link page (phase 2) and the QR tab (phase 3) exist, so links to them would answer 404.                                                         | Phase 1  | Phases 1–3 | Resolved (2026-12-11): each phase links only to pages that exist. In phase 1 "Laburtu" goes back to the list, which names the new link, the card's title is plain text, and the "…" menu has Ireki and Eten or Aktibatu; phase 2 adds the page links, Editatu and Ezabatu…, and opens the new link's page; phase 3 adds QR kodea and the thumbnail |

## Phase 1: List and create short links in the dashboard ✅

**Description:** The two new sections in the navigation, the Laburdurak list with its empty state, search and pages, paste-to-create, the card with copy and its "…" menu, and pausing from the menu. QR kodeak joins the navigation in phase 3, with its page, so no menu item leads nowhere in between.

> Design: artboards `Laburdurak`, `LaburdurakHutsik`, `LaburdurakMugikorra`, `ArbelaMugikorraGehiago` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>

**Outside-in TDD checklist:**

- [x] Acceptance test (B3, B6, B13): the list's handlers (create from paste, pause, resume) with the slice's fakes
- [x] Component test (B1): `SectionNav` and `DashboardNav` on desktop and mobile, "Gehiago" and its list
- [x] Component test (B2, B4, B5, B7): the list page's view: empty, with links, search, next page; `ShortLinkCard`; `CopyButton`
- [x] Component test (B6): `OverflowMenu` by role and label, without JavaScript

**To-do:**

- [x] Route `laburdurak/`
- [x] `PasteField`, `CopyButton`, `OverflowMenu`, `ShortLinkCard`; `DashboardNav` with "Gehiago"
- [x] Messages under `dashboard_links_…` (`dashboard_qr_codes_…` wait for phase 3, which adds QR kodeak)
- [x] Update the design system: `DashboardNav` (README, preview), new `PasteField`, `CopyButton`, `OverflowMenu` (README, preview, `bundle.js`, `bundle.css`, `index.d.ts`), `design-system.json` `lastChange`. Also the six new icons in `bundle.js` and `IconName`.
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] With the `run-app` skill: the list, empty and full, and the open menu, at 390 px and 1440 px, against the artboards. Checked by hand by the user on `bun run dev` instead, 2026-12-13; their review moved the PasteField focus ring to the whole pill and dropped a pasted `https://`.

## Phase 2: Create, edit and delete a short link on its own page ✅

**Description:** The full form with the chosen code, the link's page with its Laburdura tab, the delete confirmation, and the 404 page. See risk 2 for the size.

**Deviations:** the tabs show only Laburdura, and the header has no QR sticker: QR kodea, Estatistikak and the sticker come in phase 3 with their pages (risk 4). `berria` joined the reserved codes, since `/laburdurak/berria` is the form. After a look on `bun run dev`, the header shows the status as a pill and the Aktibo switch lives only in the Egoera card, which spans the page's width; the switch turns at once, without reloading the page.

> Design: artboards `LaburdurakBerria`, `LaburdurakBerriaErroreak`, `LaburduraOrria`, `LaburduraEzabatu`, `LaburduraMugikorra`, `ArbelaEzDago` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>

**Outside-in TDD checklist:**

- [x] Acceptance test (B8, B9, B10, B11, B13): the form's, edit's and delete's handlers with the fakes, every `CreateShortLink` and `EditShortLink` error, the proposed code
- [x] Component test (B8): `ShortLinkForm`: fields, the folded campaign, each error tied to its field
- [x] Component test (B9): `ShortLinkHeader` and `SectionTabs`
- [x] Component test (B15): the 404 page: its heading, one link to `/`, no navigation

**To-do:**

- [x] Routes `laburdurak/berria/`, `laburdurak/[code]/`, `laburdurak/[code]/ezabatu/`, and `src/app/not-found.tsx` with its messages (`not_found_…`)
- [x] `ShortLinkForm`, `ShortLinkHeader`, `SectionTabs`; the form draws its proposed code with the slice's `RandomSource` on render and posts it as `proposedCode`
- [x] Update the design system: `SectionTabs` (README, preview, bundle, types)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] With `run-app`: create with a chosen code, a taken one, a KODE loop; edit; pause; delete; at both widths. (Checked by hand on `bun run dev` by the owner, 2026-12-14.)

## Phase 3: Show what comes later as "laster" ✅

**Description:** The QR kodeak page, the QR kodea and Estatistikak tabs, the QR thumbnails and the click counts in their "laster" state, so the tool is whole and E3 and E5 only switch their parts on.

> Design: artboards `LaburduraQr`, `LaburduraEstatistikak`, `QrKodeak` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>

**Outside-in TDD checklist:**

- [x] Component test (B12): `SoonPanel` on both tabs and the QR kodeak page: says what is coming, has no working control, links to the QR generator where the design does
- [x] Component test (B1): QR kodeak in `SectionNav` on desktop and in "Gehiago" on mobile

**To-do:**

- [x] Routes `qr-kodeak/`, `laburdurak/[code]/qr/` and `…/estatistikak/`; `SoonPanel`
- [x] Comment on the E3 and E5 epics (#23, #36) naming the "laster" parts each one switches on

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Next step

Every phase is done. Next on the board: plan 07, Safe Browsing. Plan 05 still waits for its last check (B9): a phone scan of a test link's QR code and the p95 timing from a second location.
