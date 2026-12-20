# 0035: Save a short link's QR design in the qr-code slice, versioned

**Status:** Accepted

## Context

A short link's QR code is drawn from a design (frame, dots, corners, colours, frame text) that people choose in the designer. To show the code as it was printed on the link's tab, on its thumbnails and in the list of QR codes, the design has to be kept.

Three forces shape where and how. The short-links slice must not learn the qr-code slice's types ([0031](0031-data-across-slices.md) keeps slices apart, with no foreign key across them). The designer will change: an option is added or removed, and rows saved before must keep reading. And a stored colour ends up in SVG attributes, and the design arrives from a person's browser, so nothing stored can be trusted as it is.

## Decision

- **Saved designs live in the qr-code slice,** in a `qr_designs` table with `id` (UUIDv7), `account_id` (indexed), `short_link_code` (unique), `design` (JSON text), `design_version`, `created_at` and `updated_at`. It is keyed by the link's code because a code is never reused ([0030](0030-short-link-codes.md)) and the dashboard knows a link by its code. There is no foreign key to `short_links` or `accounts`. The short links' table gets no column for it.
- **Every design is stored versioned.** The code has `QR_DESIGN_VERSION`, now 1. Every change to the stored shape bumps it, an added option too. Each version's shape is its own frozen type, apart from `QrDesign`, and a pure upgrade step per version runs in a chain on read: a removed option maps to its nearest one, a new option gets its default. Writes always store the current version; old rows upgrade lazily, never in a migration. Golden fixtures of every past version stay in the tests for good, and each must upgrade to a valid current design.
- **A design is checked on the way in and on the way out.** Saving accepts only styles the designer offers, `#RRGGBB` colours, frame text of at most 16 characters and no other field. Reading checks the upgraded design again.
- **A row that can't be read is `unreadable`:** a corrupt row, a version newer than the code (after a rollback) or a design that fails today's checks. The tab shows the default design with a notice, and the row stays until the person saves.
- **The design leaves with its owner.** Deleting the link deletes its design (`short-link.deleted`), deleting the account deletes all of them (`account.deleted`, with a nightly reconciliation for what a failed handler left), and the data export has them under `qrDesigns`. A log line for saving or deleting holds no part of the design: frame text is text a person typed.
- **No R2 for QR exports.** Images are made in the browser; only the design is stored.

## Alternatives considered

- **A JSON column on `short_links`.** One row fewer, but the short-links slice would have to validate a qr-code type and migrate with it.
- **Keyed by the link's id.** Ties the table to a short-links row the dashboard doesn't expose; the code is the key the dashboard uses.
- **Upgrading every row in a migration when the shape changes.** Faster reads, but a migration over customer data for each designer change, with no rollback if the code does.
- **Unversioned JSON, tolerant reader.** Silently drifts: an option removed years later reads as garbage rather than as its nearest option.

## Consequences

- A designer change costs a version: a frozen type, an upgrade step and a fixture. The cost is deliberate, and a test fails when a version has no fixture.
- A rollback to code older than a row's version shows that link's design as unreadable until it is saved again, never as a wrong one.
- A design can outlive its link until the `short-link.deleted` handler or the account's deletion removes it; a failed handler leaves it until then, and nothing reads a design without its link.
- The renderer isn't versioned: a re-download can differ slightly in drawing, never in content.
