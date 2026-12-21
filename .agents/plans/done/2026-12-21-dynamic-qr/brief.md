<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: E3 · Dynamic QR

## Description

Every short link gets a dynamic QR code: it encodes `HTTPS://KODE.EUS/Q/<CODE>` in uppercase (alphanumeric mode, a less dense code), is designed with the QR generator's own design options, saves its design with the link and downloads as PNG, SVG or WebP. The dashboard's "laster" parts from E2 (the QR kodea tab, the QR thumbnails, the QR kodeak section) come alive. The anonymous generator at `kode.eus/` keeps working exactly as today. The user asked for the whole epic to run on autopilot, with every question settled while planning.

## Sources

- Epic: #23 — E3 · Dynamic QR (milestone MVP). Issues: #24 extract the QR designer, #25 encode `HTTPS://KODE.EUS/Q/<CODE>` in uppercase, #26 save the QR design per link and download PNG/SVG/WebP. The epic's comment lists the "laster" parts plan 06 of E2 left: `/qr-kodeak`, `/laburdurak/<code>/qr`, `QrSoonThumbnail` and the card menu's QR kodea item.
- Docs: [MVP.md: Dynamic QR codes](../../../docs/MVP.md#dynamic-qr-codes), [URLS.md: QR codes and the uppercase trick](../../../docs/URLS.md#qr-codes-and-the-uppercase-trick), [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [SCANNER_COMPATIBILITY.md](../../../docs/SCANNER_COMPATIBILITY.md), decisions [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md), [0021](../../../docs/decisions/0021-in-process-domain-events.md), [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md), [0029](../../../docs/decisions/0029-autopilot-per-plan.md), [0031](../../../docs/decisions/0031-data-across-slices.md).
- Design: the page designs canvas (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>), artboards `LaburduraQr` (a link's QR kodea tab), `QrKodeak` (the QR kodeak list) and `QrKodeaBerria` (a new QR code), drafted during E2.

## Execution order

1. Extract the QR designer (#24): a refactor the next plans build on.
2. A link's QR code (#25): the encoding first, then the QR kodea tab and the thumbnails, with the default design.
3. Saved QR designs (#26): storage, versioning and deletion, then the save in the UI.
4. The QR kodeak section: the list, then the new-QR flow; closes the epic.

## Decisions taken while planning

- **Autopilot:** the whole board. Each UI phase and the decision record carry a sign-off, so their pull requests wait for the user.
- **D1. Where saved designs live:** in the qr-code slice, in its own `qr_designs` table, keyed by the short link's code (codes are never reused) and the owner's `account_id`, with no foreign key across slices. Rejected: a JSON column on `short_links`, which would make the short-links slice validate a qr-code type.
- **D2. What QR kodeak lists:** only links with a saved design. A download saves the design shown, and "Sortu QR kodea" saves the default design, so every printed code is listed.
- **D3. The host:** the code always holds the production address `HTTPS://KODE.EUS/Q/<CODE>`, on every host, dev and preview included: a printed code is fixed for good.
- **D4. Encoding mode:** alphanumeric for a link's code only; the anonymous generator stays in byte mode, so its codes don't change.
- **D5. Thumbnails:** server-rendered SVG from `renderQrSvg`, in the saved design or the default one, with the frame text as `<text>` in the page's frame font.
- **D6. No R2 for QR exports:** files are made in the browser, as in the generator. `ARCHITECTURE.md` says so.
- **D7. Paused and blocked links:** a paused link's code can be designed, saved and downloaded; on a blocked link, save and download are disabled, with a notice.
- **D8. Design options:** the tab has the generator's full design options, not the artboard's reduced set. "Gorde diseinua" is enabled only with unsaved changes; no prompt on leaving.
- **D9. Copy:** the artboards' Basque copy word for word; new texts are read at each UI sign-off. No separate copy-review plan.
- **D10. Versioned designs:** a row keeps `design_version` beside its `design` JSON, and the code has `QR_DESIGN_VERSION = 1`. Every change to the stored shape bumps the version, even an added option. A pure upgrade step per version runs in a chain on read: a removed option maps to its nearest one, a new one gets its default. Writes always store the current version; old rows upgrade lazily. Each version's stored shape is its own frozen type, apart from `QrDesign`. Golden fixtures of every past version stay in the tests forever and must upgrade to a valid current design. A newer version than the code (after a rollback) or a corrupt row reads as `unreadable`: the default design with a notice, and the row stays until the person saves. The renderer is not versioned: a re-download can differ slightly in drawing, never in content.
- **D11.** The `LaburduraQr` line "QR sortzailearen diseinatzaile bera, laburdura honekin gordeta." is dropped: the options on screen and the "Gorde diseinua" button already say it.
- **Risk accepted:** a failed `short-link.deleted` handler leaves a design whose link is gone until the account is deleted; it holds nothing a link doesn't.
- **Terms (Basque confirmed by the user):** dynamic QR code _QR kode dinamikoa_ (plain _QR kodea_ where context says it; the "laster" title "QR kode editagarriak" becomes "QR kode dinamikoak"); QR code _QR kodea_; QR generator _QR sortzailea_; QR design _Diseinua_; scan, the noun _eskaneatzea_ and the verb _eskaneatu_. Code only: the designer component, the design version, the `short-link.deleted` event.
