<!-- Board: ./board.md -->

# Plan: The QR kodeak section

**Issue:** none of its own; closes epic #23

## Goal

Turn on the dashboard's QR kodeak section: the account's dynamic QR codes in one list, ready to download or redesign, and "Sortu QR kodea", which creates a short link and opens its QR design.

## Behaviour

- **B1.** QR kodeak lists the account's links that have a saved design (D2), newest link first, as Laburdurak, 50 a page, with the same search as Laburdurak (title, destination, code). — _proved by:_ `list-short-links.acceptance.test.ts` (lists only the links with the codes it is given), `short-link-codes-filter.contract.test.ts`
- **B2.** Each card shows the code in its saved design, the link's name and destination, its status, "Eskaneatzea: laster", "Deskargatu", which downloads `kode-<code>.png` in the saved design, and "Diseinua", which opens the link's QR kodea tab. — _proved by:_ `qr-codes-view.test.tsx` (lists each code…, downloads kode-<code>.png…)
- **B3.** A blocked link's card has "Deskargatu" disabled. — _proved by:_ `qr-codes-view.test.tsx` (keeps Deskargatu off on a blocked link's card only)
- **B4.** With no saved design, the section shows an empty state with "Sortu QR kodea"; the generator panel ("Inoiz aldatuko ez den QR bat behar duzu?…") shows in both states. — _proved by:_ `qr-codes-view.test.tsx` (empty state), `generator-panel.test.tsx`; the page renders the panel under both
- **B5.** `/qr-kodeak/berria` has the new-link form with the artboard's lead and "Jarraitu diseinura"; a valid form creates the link, saves the default design with it and opens its QR kodea tab. — _proved by:_ `create-qr-code-handler.acceptance.test.ts` (creates the link, saves the default design…), `short-link-form-labels.test.tsx`
- **B6.** The form refuses and limits exactly as the new-link form does, with the same messages, and stores nothing. — _proved by:_ `create-qr-code-handler.acceptance.test.ts` (refuses a field…, refuses a post from another site, says the account's limit…)
- **B7.** When the link is created but its design can't be saved, the person still lands on its QR kodea tab, and the failure is logged. — _proved by:_ `create-qr-code-handler.acceptance.test.ts` (still opens the tab when the design can't be saved…)
- **B8.** "Utzi" goes back to QR kodeak. — _proved by:_ `short-link-form-labels.test.tsx`

## Context

### Sources

- [brief.md](brief.md) (D2, D7, D9); the epic's comment on the "laster" parts.
- Design: artboards `QrKodeak` and `QrKodeaBerria` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>.

### Key files

| Area     | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Section  | [qr-kodeak/page.tsx](<../../../src/app/dashboard/(signed-in)/qr-kodeak/page.tsx>), [soon-panel.tsx](../../../src/short-links/infrastructure/ui/soon-panel.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Patterns | [laburdurak/page.tsx](<../../../src/app/dashboard/(signed-in)/laburdurak/page.tsx>), [laburdurak/berria/page.tsx](<../../../src/app/dashboard/(signed-in)/laburdurak/berria/page.tsx>), [links-view.tsx](../../../src/short-links/infrastructure/ui/links-view.tsx), [short-link-form.tsx](../../../src/short-links/infrastructure/ui/short-link-form.tsx), [short-link-actions.ts](../../../src/app/dashboard/short-link-actions.ts), [link-list-handlers.ts](../../../src/short-links/infrastructure/web/link-list-handlers.ts), [list-short-links.ts](../../../src/short-links/application/list-short-links.ts) (`ListShortLinks`) |

### Terms

- **Hit** (updated, from planned): its `qr` kind gets its Basque name: a scan, the noun _eskaneatzea_, the verb _eskaneatu_ (confirmed); `click` and `view` stay unnamed until E5. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **Routes:** `qr-kodeak/` (list or empty) and `qr-kodeak/berria/`, `noindex`. `berria` is already a reserved code.
- **Listing:** the qr-code slice's `ListLinkQrDesigns` query from plan 03 (codes and designs) and short-links' `ListShortLinks` with a new `codes` filter, so search, order and paging stay in the short-links slice; the route joins the two. The codes go to D1 as one JSON parameter, `json_each(:codes::text)`, as `delete_short_links.sql` does: D1 allows 100 bound parameters, and an account can hold 1,000 links.
- **Components:** `QrCodeCard` and `QrCodesView` in qr-code `infrastructure/ui/` take the link's fields as props (no short-links import); "Deskargatu" uses `QrDesigner`'s export path with the saved design, and calls the outliner's `load()` (which imports opentype.js and fetches the frame font, once) on the first click, never when a card mounts.
- **New QR:** `ShortLinkForm` gains the submit label and where to go after; a `createQrCode` Server Action creates through `CreateShortLink`, then saves `defaultDesign` through `SaveLinkQrDesign`.
- **Copy:** from the artboards: `dashboard_qr_codes_lead`, `dashboard_qr_codes_create` ("Sortu QR kodea"), `dashboard_qr_codes_search`, `dashboard_qr_codes_scans_soon` ("Eskaneatzea: laster"), `dashboard_qr_codes_download`, `dashboard_qr_codes_design`, `dashboard_qr_codes_new_…` ("QR kode berria…", "Jarraitu diseinura"); the empty state drafted; `dashboard_qr_codes_soon_…` go.

## Open questions and risks

| #   | Question or risk                                               | Source        | Affects | Status                                           |
| --- | -------------------------------------------------------------- | ------------- | ------- | ------------------------------------------------ |
| 1   | What QR kodeak lists.                                          | Planning (D2) | Phase 1 | Resolved: links with a saved design              |
| 2   | Their order: saved order would move paging out of short-links. | Audit         | Phase 1 | Resolved: newest link first, as Laburdurak       |
| 3   | Up to 1,000 codes in one query.                                | Audit         | Phase 1 | Resolved: one JSON parameter through `json_each` |
| 4   | Each card's download brings opentype.js and the frame font.    | Audit         | Phase 1 | Resolved: loaded on the first click              |

## Phase 1: List the account's QR codes

> Design: artboard `QrKodeak` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the list, a search, the empty state and a blocked card, at 390 px and 1440 px; the new Basque texts

**Outside-in TDD checklist:**

- [x] Acceptance test (B1): `ListShortLinks` with `codes`, with the fakes, joined with `ListLinkQrDesigns`'s answer
- [x] Contract test (B1): the `codes` filter against the fake and D1, with more than 100 codes
- [x] Component test (B2, B3, B4): `QrCodesView` and `QrCodeCard`: full, empty, a search, a blocked card, a download through the in-memory saver that loads the outliner only on the click

**To-do:**

- [x] The `codes` filter on `ListShortLinks` and its query
- [x] `QrCodesView`, `QrCodeCard`; the route replaces the "laster" panel
- [x] Messages; drop `dashboard_qr_codes_soon_…`
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app`: the screens of the sign-off.

## Phase 2: Create a QR code from QR kodeak

> Design: artboard `QrKodeaBerria` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the form, its errors and the tab it opens, at 390 px and 1440 px; the new Basque texts

**Outside-in TDD checklist:**

- [x] Acceptance test (B5, B6, B7): the `createQrCode` handler with the fakes of both slices: created and saved, invalid, limited, the save failing
- [x] Component test (B5, B8): the form's lead, button and "Utzi"

**To-do:**

- [x] Route `qr-kodeak/berria/`, the `createQrCode` action and its handler
- [x] `ShortLinkForm`'s label and destination props
- [x] Messages
- [x] `docs/ROADMAP.md` and `docs/MVP.md`: mark dynamic QR codes done if they track it (they don't)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app`: the screens of the sign-off.

## Next step

Both phases are built; only the sign-off screens (`run-app`, phases 1 and 2) are unchecked. Once the user has looked at them, tick the two Verify items, mark the phases ✅, tick this plan on `board.md` and archive the board with `git mv` into `done/`. The commit that finishes phase 2 ends its body with `Closes #23`.
