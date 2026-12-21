<!-- Board: ./board.md -->

# Plan: Saved QR designs

**Issue:** #26 (epic #23)

## Goal

Keep each short link's QR design in D1, versioned so later designers can change their options without breaking saved designs, deleted with its link and its account, and exported with the account's data; then save it from the QR kodea tab, so the tab and the thumbnails show the code as it was printed.

## Behaviour

- **B1.** Saving a design for an owned link stores it; saving again replaces it. A link the account doesn't own, or an unknown code, answers `not-found` and stores nothing. — _proved by:_ `save-link-qr-design.acceptance.test.ts` ("stores the design of a link", "replaces the design saved before…", "answers not-found… when another account's design holds the code"); the use case can't see short links, so an unknown code or another account's link is refused by the route in phase 3
- **B2.** A design is checked before it is stored: a frame, dot or corner style not in the designer, a colour not `#RRGGBB`, or frame text over 16 characters, a field the designer doesn't have, or JSON over 2 KB answers `invalid`. — _proved by:_ `parse-qr-design.test.ts`; `save-link-qr-design.acceptance.test.ts` ("answers invalid and stores nothing for %s"); the 2 KB limit holds by construction, since the exact fields and their bounds never reach it
- **B3.** Reading a link's design answers `saved` with the design in the current version, `none` when nothing was saved, or `unreadable` for a corrupt row, a version newer than the code, or a design that fails B2's checks once upgraded: a stored colour goes into the SVG's attributes, so reading checks it again. — _proved by:_ `get-link-qr-design.acceptance.test.ts`; `upgrade-stored-design.test.ts` ("answers unreadable for %s"); `d1-link-qr-design-repository.integration.test.ts` ("reads a row with %s as a design with none")
- **B4.** A design is always written in the current version (`QR_DESIGN_VERSION`); every stored row of every past version, kept as golden fixtures, reads as a valid current design. — _proved by:_ `upgrade-stored-design.test.ts` ("reads the stored design of version $version…", "has a golden fixture for every version…"); `d1-link-qr-design-repository.integration.test.ts` ("writes the current version, as JSON")
- **B5.** Deleting an account deletes its saved designs; the nightly reconciliation deletes the designs of accounts that no longer exist; both are safe to run twice. — _proved by:_ `delete-account-qr-designs.acceptance.test.ts`; `workers/__tests__/qr-design-reconciliation.test.ts`; `workers/__tests__/jobs.integration.test.ts` ("deletes the saved QR designs of accounts that are gone…")
- **B6.** The data export holds a `qrDesigns` key: each design with its link's code and when it was saved. — _proved by:_ `export-qr-design-data.acceptance.test.ts`
- **B7.** Deleting a short link deletes its saved design. — _proved by:_ `delete-short-link.acceptance.test.ts` ("publishes short-link.deleted after deleting the link"); `delete-link-qr-design.acceptance.test.ts`
- **B8.** A log line for saving or deleting a design holds no part of the design: frame text is text a person typed. — _proved by:_ `save-link-qr-design.acceptance.test.ts` ("logs the outcome without any part of the design"); `delete-link-qr-design.acceptance.test.ts` ("logs the outcome without the code or any part of the design")
- **B9.** The QR kodea tab opens on the saved design, or the default one; an `unreadable` design opens the default with a notice, and the row stays until the person saves. — _proved by:_ `link-qr-designer.test.tsx` ("opens on the saved design…", "opens on the default design with a notice…"); `save-link-qr-design-handler.acceptance.test.ts` ("saves the design…, and the tab then loads it")
- **B10.** "Gorde diseinua" is enabled only when the design differs from the saved one (or nothing is saved), and saves it, with a confirmation; a download saves the design shown, then downloads. When that save fails (offline, or the link deleted meanwhile), the file still downloads and a notice says the design wasn't saved. Poor contrast or undrawable frame text warns as in the generator and blocks neither save nor download. — _proved by:_ `link-qr-designer.test.tsx` ("saves a first design…", "saves the design before it downloads…", "still downloads the file, with a notice…", "saves a design with poor contrast")
- **B11.** On a blocked link, "Gorde diseinua" is disabled, as download is. — _proved by:_ `link-qr-designer.test.tsx` ("keeps save and download off for a blocked link…")
- **B12.** Thumbnails on the cards and in the header show the saved design, or the default one. — _proved by:_ `list-link-qr-designs.acceptance.test.ts`; `link-qr-thumbnail.test.tsx` ("draws the link's saved design…")

## Context

### Sources

- [brief.md](brief.md) (decisions D1, D2, D7, D8, D10); issue #26; [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md), [0021](../../../docs/decisions/0021-in-process-domain-events.md), [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md), [0028](../../../docs/decisions/0028-reylo-d1.md), [0031](../../../docs/decisions/0031-data-across-slices.md).
- Design: artboard `LaburduraQr` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> ("Gorde diseinua").

### Key files

| Area               | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Patterns to follow | [delete-account-short-links.ts](../../../src/short-links/application/delete-account-short-links.ts), [list-short-link-owners.ts](../../../src/short-links/application/list-short-link-owners.ts), [export-short-link-data.ts](../../../src/short-links/application/export-short-link-data.ts), [d1-short-link-repository.ts](../../../src/short-links/infrastructure/d1-short-link-repository.ts), [short-link-repository.contract.test.ts](../../../src/short-links/infrastructure/__tests__/short-link-repository.contract.test.ts), [register-short-links.ts](../../../src/short-links/infrastructure/register-short-links.ts) |
| Wiring             | [src/app/dashboard/container.ts](../../../src/app/dashboard/container.ts), [src/app/dashboard/events.ts](../../../src/app/dashboard/events.ts), [workers/jobs.ts](../../../workers/jobs.ts), [workers/jobs-container.ts](../../../workers/jobs-container.ts), [workers/short-link-reconciliation.ts](../../../workers/short-link-reconciliation.ts), [esportatu/route.ts](<../../../src/app/dashboard/(signed-in)/ezarpenak/esportatu/route.ts>)                                                                                                                                                                                  |
| Events             | [src/shared/events/domain/domain-event.ts](../../../src/shared/events/domain/domain-event.ts) (`DomainEvent`, `AccountDeleted`), [delete-short-link.ts](../../../src/short-links/application/delete-short-link.ts) (`DeleteShortLink`)                                                                                                                                                                                                                                                                                                                                                                                            |
| Storage            | `reylo/migrations/`, `reylo/schema.sql`, `src/qr-code/infrastructure/queries/` (new)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Design             | [qr-design.ts](../../../src/qr-code/domain/qr-design.ts) (`QrDesign`, `MAX_FRAME_TEXT_LENGTH`), [colour.ts](../../../src/qr-code/domain/colour.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

### Terms

- **QR design** (backfill, then updated): everything people choose about how a code looks, saved with a short link as its design, in a versioned stored shape. Code: `QrDesign`; saved, `LinkQrDesign`; the version, `QR_DESIGN_VERSION`. Basque: _Diseinua_ (confirmed); the version, none. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Domain event** (updated): adds `short-link.deleted` (`ShortLinkDeleted`). Basque: none. Phase 2.

### Contracts

- **Decision record:** `docs/decisions/<next number>-saved-qr-designs.md`, D1 and D10 of the brief, added to the README's list.
- **D1:** migration `reylo/migrations/<timestamp>_qr_designs.sql`: `qr_designs` with `id` (UUIDv7), `account_id` (indexed, no foreign key), `short_link_code` (unique), `design` (JSON text), `design_version` (integer), `created_at`, `updated_at`. Keyed by code because codes are never reused and the dashboard knows a link by its code (`ShortLinkView` has no id).
- **Domain:** `LinkQrDesign`, an immutable aggregate (`create`, `restore`, `redesign`); `parseQrDesign(unknown)` for B2; `src/qr-code/domain/stored-design/` with one frozen type per version (`StoredQrDesignV1`), `QR_DESIGN_VERSION` and `upgradeStoredDesign(version, data)` answering a current `QrDesign` or `unreadable`.
- **Ports:** `LinkQrDesignRepository extends Repository<LinkQrDesign>` (whose only member is `save`) with `findByCode(accountId, code)`, `deleteByCode(code)`, `deleteByAccount(accountId)`, `listOwners()`, `listByAccount(accountId)`.
- **Use cases** (qr-code `application/`, classes per 0022): commands `SaveLinkQrDesign` (input: accountId, code, design as `unknown`), `DeleteLinkQrDesign` (on `short-link.deleted`), `DeleteAccountQrDesigns` (on `account.deleted`); queries `GetLinkQrDesign`, `ListQrDesignOwners`, `ExportQrDesignData`, and in phase 3 `ListLinkQrDesigns` (the account's saved designs by code, for list pages; plan 04 reuses it). Ownership: the route checks the link with short-links' `GetShortLink` for the account first; the qr-code commands also filter by `account_id`.
- **Event:** `ShortLinkDeleted` `{ type: "short-link.deleted", accountId, code, occurredAt }` in `src/shared/events/`, published by `DeleteShortLink` after the delete. `DeleteAccountShortLinks` publishes nothing: `account.deleted` covers it.
- **Jobs Worker:** `workers/qr-design-reconciliation.ts` beside the short links' one, through `ListExistingAccounts`; `registerQrCodeJobs`.
- **Server Action:** `saveLinkQrDesign` in `src/app/dashboard/`, with the origin check the other actions have.
- **Export:** a part under `qrDesigns`.
- **Privacy policy:** already lists "QR kodearen diseinua" with the links; check its retention line covers deletion with the link and the account, and change it only if not.

## Open questions and risks

| #   | Question or risk                                                        | Source         | Affects | Status                                                                                     |
| --- | ----------------------------------------------------------------------- | -------------- | ------- | ------------------------------------------------------------------------------------------ |
| 1   | Where saved designs live.                                               | Planning (D1)  | Phase 1 | Resolved: the qr-code slice, keyed by code, no foreign key across slices                   |
| 2   | Later designers change their options.                                   | Planning (D10) | Phase 1 | Resolved: versioned rows, upgrade steps on read, golden fixtures                           |
| 3   | A stored colour reaches SVG attributes unescaped.                       | Audit          | Phase 1 | Resolved: reading checks the design again (B3)                                             |
| 4   | The Server Action could store arbitrary data.                           | Audit          | Phase 1 | Resolved: unknown fields and JSON over 2 KB are refused (B2)                               |
| 5   | Phase 1 passes 15 files.                                                | Planning       | Phase 1 | Resolved: accepted; storage ships with its deletion and export                             |
| 6   | A failed `short-link.deleted` handler leaves a design without its link. | Planning       | Phase 2 | Resolved: accepted; the account's deletion removes it                                      |
| 7   | A save fails during a download; a design has poor contrast.             | Audit          | Phase 3 | Resolved: the file still downloads, with a notice; contrast warns and blocks nothing (B10) |
| 8   | List pages need every saved design of the account.                      | Audit          | Phase 3 | Resolved: `ListLinkQrDesigns` comes here, not in plan 04                                   |

## Phase 1: Store versioned QR designs, and delete and export them with the account ✅

> Sign-off: accept the saved QR designs decision record

**Description:** Storage, versioning and the account's data, with no UI: the "Account data leaves with its owner" rule ships with the table. Over 15 files likely: the aggregate, the versioned reader, the port, the D1 adapter and its queries, the fake, five use cases, registration, wiring and the record are one storage change.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B2, B8): `SaveLinkQrDesign` with the in-memory repository and a recording logger
- [x] Acceptance test (B3): `GetLinkQrDesign`: saved, none, unreadable
- [x] Acceptance test (B5): `DeleteAccountQrDesigns` twice
- [x] Unit test (B5): the reconciliation with fakes for both slices, `workers/__tests__/qr-design-reconciliation.test.ts`, as `short-link-reconciliation.test.ts`; `workers/__tests__/jobs.integration.test.ts` runs it in the daily jobs
- [x] Acceptance test (B6): `ExportQrDesignData`
- [x] Unit test (B3, B4): `upgradeStoredDesign` over every golden fixture in `src/qr-code/domain/stored-design/__testing__/` (`v1.json`, …); a newer version, corrupt data, a colour that isn't `#RRGGBB` and an unknown field are `unreadable`
- [x] Unit test (B2): `parseQrDesign` edge cases
- [x] Contract test: `LinkQrDesignRepository` against the fake and D1 (`startLocalD1()`)

**To-do:**

- [x] Write the decision record and add it to the README
- [x] `qr_designs` in `reylo/schema.sql`, its migration generated with `bun run db:generate qr_designs` in the same commit, and the queries under `src/qr-code/infrastructure/queries/`
- [x] Domain: `LinkQrDesign`, `parseQrDesign`, `stored-design/`
- [x] Port, D1 adapter, in-memory fake, `registerQrCode` and `registerQrCodeJobs`
- [x] The five use cases (not `DeleteLinkQrDesign`); wire `account.deleted` in `events.ts`, the reconciliation in `workers/jobs.ts`, the export part in `esportatu/route.ts`
- [x] `docs/ARCHITECTURE.md`: `qr_designs` belongs to the qr-code slice, keyed by code; no R2 for QR exports (D6)
- [x] Write this phase's **Terms** to their glossary (the privacy policy's retention line gains "with the link" in phase 2, when deleting a link deletes its design)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] `bun run queries` builds the new queries against the migration.

## Phase 2: Delete a link's design with the link ✅

**Description:** The first event a slice other than accounts publishes, and its handler.

**Outside-in TDD checklist:**

- [x] Acceptance test (B7): `DeleteShortLink` publishes `short-link.deleted` through `RecordingEventPublisher`, and not when the link isn't found
- [x] Acceptance test (B7, B8): `DeleteLinkQrDesign` removes the design, and is a no-op without one

**To-do:**

- [x] `ShortLinkDeleted` in `src/shared/events/` and `DomainEvent`
- [x] `DeleteShortLink` takes `EventPublisher` and publishes after the delete: take it out of the loop that registers it with `PauseShortLink` and `ResumeShortLink` (`register-short-links.ts`), and update `__testing__/use-cases.ts` and `register-short-links.integration.test.ts`
- [x] `DeleteLinkQrDesign`; wire `short-link.deleted` in `events.ts`
- [x] `privacy.eu.mdx`, retention: a deleted link's design goes with it (left out of phase 1, where it wasn't true yet)
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 3: Save a link's QR design from its tab ✅

> Design: artboard `LaburduraQr` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>
> Sign-off: the tab with a saved design, after a save, with unsaved changes, with an unreadable design, and on a blocked link, at 390 px and 1440 px; the thumbnails showing a saved design; the new Basque texts

**Description:** The UI over phase 1: "Gorde diseinua", save on download, the saved design on the tab and in the thumbnails.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B9): the save action's handler and the tab's loading, with the fakes of both slices
- [x] Component test (B9, B10, B11): `LinkQrDesigner` with a saved design, unsaved changes, an unreadable notice, a blocked link; a download calls save first, and still downloads with a notice when the save fails; a poor-contrast design saves
- [x] Acceptance test (B12): `ListLinkQrDesigns` with the fake
- [x] Component test (B12): `LinkQrThumbnail` with a saved design

**To-do:**

- [x] `saveLinkQrDesign` Server Action and its handler
- [x] The tab loads `GetLinkQrDesign` and passes it to `LinkQrDesigner`, which gains "Gorde diseinua", the confirmation, the unreadable notice and the save before a download
- [x] `ListLinkQrDesigns`; the thumbnails' routes load the saved designs (`ListLinkQrDesigns` for a list page, `GetLinkQrDesign` for a header) and pass them to `LinkQrThumbnail`
- [x] Messages `dashboard_link_qr_save` ("Gorde diseinua"), `dashboard_link_qr_saved`, `dashboard_link_qr_unreadable`, `dashboard_link_qr_save_failed` (drafted), and the privacy line the designer shows

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app` (not run: unattended; see the pull request): the screens of the sign-off, at both widths, for the pull request.

## Next step

Plan 03 is done once its pull request merges. Next on the board: `04-qr-codes-section.plan.md`.
