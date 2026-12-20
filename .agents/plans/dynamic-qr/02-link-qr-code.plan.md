<!-- Board: ./board.md -->

# Plan: A short link's QR code

**Issue:** #25 (epic #23)

## Goal

Give every short link its dynamic QR code: `HTTPS://KODE.EUS/Q/<CODE>` in alphanumeric mode, designed and downloaded on the link's QR kodea tab, and drawn for real on its card and header. Designs aren't saved yet (plan 03): the tab opens on the default design each time.

## Behaviour

- **B1.** A link's QR code holds `HTTPS://KODE.EUS/Q/` and the link's code in uppercase (`abc234` gives `HTTPS://KODE.EUS/Q/ABC234`), on every host, dev and preview included. — _proved by:_ `src/qr-code/domain/__tests__/link-qr-payload.test.ts` "holds the production address with the code in uppercase"
- **B2.** That payload is written in alphanumeric mode: at error correction Q, a 6-character code gives a 25-module code (version 2) where byte mode would give 29, and a 30-character code with hyphens gives 33 where byte mode would give 37. — _proved by:_ `src/qr-code/infrastructure/__tests__/qrcode-generator-encoder.test.ts` "writes a short link's address in alphanumeric mode…"
- **B3.** The anonymous generator's codes don't change: every content type is still written in byte mode, with the same matrix as before. — _proved by:_ `src/qr-code/infrastructure/__tests__/qrcode-generator-encoder.bytes.test.ts` "still gives %s the same matrix"
- **B4.** Scanned with the iPhone and Android cameras, a downloaded code opens `kode.eus/q/<code>` and lands on the link's destination. — _manual: a real phone (sign-off). A code made locally points at production (D3), so the check uses a link created in production and a local link with the same chosen code._
- **B5.** The QR kodea tab of an owned link shows the link's header and tabs, a line naming the address the code holds, and the designer on the default design (frame text "Eskaneatu"), and downloads `kode-<code>.png`, `.svg` or `.webp`. — _proved by:_ `src/qr-code/infrastructure/ui/__tests__/link-qr-designer.test.tsx` "names the address the code holds…" and "downloads kode-<code>.png"; `src/short-links/infrastructure/ui/__tests__/link-tab-views.test.tsx` "shows the link's header and its tab marked…"
- **B6.** A paused link's tab works in full. A blocked link's tab shows the designer with download disabled and a notice that a blocked link's code leads to `kode.eus/esteka-blokeatuta`. — _proved by:_ `link-qr-designer.test.tsx` "keeps the download off for a blocked link…" (a paused link is the active path: the designer takes only `downloadable`)
- **B7.** Each link card and the link's header show the link's code as a thumbnail in the default design without its frame (`frame: "none"`, so no frame text; colours, dots and corners kept), drawn in the browser, which opens the QR kodea tab and keeps its accessible name (`dashboard_link_qr_thumbnail`). Until it is drawn, and without JavaScript, the thumbnail is a still placeholder of the same size, a grey QR outline with no spinner, with the same link and name. — _proved by:_ `src/qr-code/infrastructure/ui/__tests__/link-qr-thumbnail.test.tsx` (three tests); `short-link-card.test.tsx` "opens the link's QR tab from its thumbnail and its menu"; `short-link-header.test.tsx` "opens the QR tab from its QR thumbnail"
- **B8.** Another account's code, or an unknown one, still answers the 404 page on the tab. — _proved by:_ (existing `ownedLink` tests)
- **B9.** The QR kodeak section's "laster" panel is titled "QR kode dinamikoak". — _proved by:_ `src/app/dashboard/(signed-in)/qr-kodeak/__tests__/page.test.tsx` "says QR codes you can change are coming soon"

## Context

### Sources

- [brief.md](brief.md) (decisions D3, D4, D5, D7, D8, D9, D11); issue #25; [URLS.md: QR codes and the uppercase trick](../../../docs/URLS.md#qr-codes-and-the-uppercase-trick).
- Design: artboard `LaburduraQr` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>. Its reduced design options are a sketch: the tab uses the generator's full set (D8). Its line "QR sortzailearen diseinatzaile bera, laburdura honekin gordeta." is left out (D11). Its "Gorde diseinua" button comes in plan 03. Its line "Eskaneatzean: … irekiko du, eta eskaneatzea zenbatuko dugu." keeps only its first clause until E5 counts scans: no page promises what doesn't happen yet.

### Key files

| Area          | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encoder       | [qrcode-generator-encoder.ts](../../../src/qr-code/infrastructure/qrcode-generator-encoder.ts) (`QrcodeGeneratorEncoder`, always `"Byte"` today), port [qr-matrix-encoder.ts](../../../src/qr-code/application/qr-matrix-encoder.ts), fake [fixed-matrix-encoder.ts](../../../src/qr-code/infrastructure/__testing__/fixed-matrix-encoder.ts), [qr-matrix-encoder.contract.test.ts](../../../src/qr-code/infrastructure/__tests__/qr-matrix-encoder.contract.test.ts) |
| Scanner traps | [scanner-compatibility.test.ts](../../../src/qr-code/domain/__tests__/scanner-compatibility.test.ts), [docs/SCANNER_COMPATIBILITY.md](../../../docs/SCANNER_COMPATIBILITY.md)                                                                                                                                                                                                                                                                                         |
| Render        | [render-qr-svg.ts](../../../src/qr-code/domain/render-qr-svg.ts) (`renderQrSvg`, `<text>` frame label without an outliner), [qr-design.ts](../../../src/qr-code/domain/qr-design.ts) (`defaultDesign`)                                                                                                                                                                                                                                                                |
| Tab           | [laburdurak/[code]/qr/page.tsx](<../../../src/app/dashboard/(signed-in)/laburdurak/[code]/qr/page.tsx>), [link-soon-views.tsx](../../../src/short-links/infrastructure/ui/link-soon-views.tsx) (`LinkQrView`, `LinkSoonView`), [link.ts](<../../../src/app/dashboard/(signed-in)/laburdurak/[code]/link.ts>) (`ownedLink`)                                                                                                                                            |
| Thumbnails    | [qr-soon-thumbnail.tsx](../../../src/short-links/infrastructure/ui/qr-soon-thumbnail.tsx), [short-link-card.tsx](../../../src/short-links/infrastructure/ui/short-link-card.tsx), [short-link-header.tsx](../../../src/short-links/infrastructure/ui/short-link-header.tsx), [link-page-view.tsx](../../../src/short-links/infrastructure/ui/link-page-view.tsx), [links-view.tsx](../../../src/short-links/infrastructure/ui/links-view.tsx)                         |
| Copy          | [messages/eu.json](../../../messages/eu.json) (`dashboard_link_qr_…`, `dashboard_qr_codes_soon_title`)                                                                                                                                                                                                                                                                                                                                                                |

### Terms

- **Dynamic QR code** (new): a short link's QR code, holding `HTTPS://KODE.EUS/Q/<CODE>` in alphanumeric mode, so the link's destination can change after printing and each scan reaches `/q/`. Code: `linkQrPayload` (`src/qr-code/domain/link-qr-payload.ts`). Basque: _QR kode dinamikoa_, or _QR kodea_ where the context says it (confirmed). Glossary: `docs/GLOSSARY.md`. Phase 1.
- **QR code** (backfill): the code KODE draws from a payload and a design. Code: `QrMatrix`, `renderQrSvg`. Basque: _QR kodea_ (confirmed). Phase 1.
- **QR generator** (backfill): the free, account-free tool on the site that makes static QR codes in the browser. Code: `QrGenerator`. Basque: _QR sortzailea_ (confirmed). Phase 1.

### Contracts

- **Payload:** `linkQrPayload(code)` in qr-code's `domain/`, `HTTPS://KODE.EUS/Q/` + the code in uppercase. The host is a constant, never read from the request (D3). A code's characters (`a-z`, `0-9`, `-`; `SHORT_LINK_CODE_ALPHABET` and `parseShortLinkCode` in short-links) are all in the alphanumeric set once uppercased; qr-code can't import short-links, so its unit test proves it on its own copy of the rule's edge cases.
- **Encoder port:** `QrMatrixEncoder.encode` takes the mode (`"byte"` or `"alphanumeric"`), `"byte"` by default, so every existing caller keeps byte mode. `QrcodeGeneratorEncoder` passes `"Alphanumeric"` to `addData` for it.
- **Thumbnail:** `LinkQrThumbnail` (qr-code `infrastructure/ui/`, a client component, D5 as changed in the audit) takes the code and draws it as inline SVG in the browser in the default design with `frame: "none"`, as `QrPreview` does, at 76 or 96 px; the server renders only its placeholder, the grey QR outline of today's `QrSoonThumbnail` without "laster", so the page doesn't jump and the server's 10 ms CPU budget isn't spent drawing up to 50 codes. `ShortLinkCard` and `ShortLinkHeader` take the thumbnail as a node or a render prop from the route, so short-links never imports qr-code; `QrSoonThumbnail` is deleted.
- **Tab:** `LinkSoonView` becomes a frame that takes its body as children (`LinkTabView`); the QR route fills it with `LinkQrDesigner` (qr-code `infrastructure/ui/`, a client component over plan 01's `QrDesigner`), given the code and whether downloads are allowed (not blocked). `LinkStatsView` keeps its "laster" panel.
- **Copy:** new `dashboard_link_qr_address` ("QR honek {address} du. Laburduraren helburua aldatzen baduzu, QR berak beste orri batera eramango du: ez duzu berriro inprimatu behar."), `dashboard_link_qr_opens` ("Eskaneatzean: {host} irekiko du."), `dashboard_link_qr_blocked` (drafted); `dashboard_link_qr_soon_title` and `_text` go; `dashboard_qr_codes_soon_title` becomes "QR kode dinamikoak". The address is a parameter.
- **CSP:** unchanged: inline SVG, files made in the browser.

## Open questions and risks

| #   | Question or risk                                                                                          | Source             | Affects             | Status                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------ | ------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | Which host the code holds.                                                                                | Planning (D3)      | All                 | Resolved: always `HTTPS://KODE.EUS/Q/<CODE>`                                                   |
| 2   | Whether the generator moves to alphanumeric mode too.                                                     | Planning (D4)      | Phase 1             | Resolved: no, only a link's code                                                               |
| 3   | Thumbnails drawn on the server could pass the free plan's 10 ms of CPU on a page of 50 links.             | Audit              | Phase 2             | Resolved: drawn in the browser, with a still placeholder rendered on the server (D5 changed)   |
| 4   | A local code points at production, where the local link doesn't exist.                                    | Audit              | Phase 2             | Resolved: the scan check pairs a production link with a local one of the same chosen code (B4) |
| 5   | Paused and blocked links.                                                                                 | Planning (D7)      | Phase 2             | Resolved: paused works in full; blocked can't download (B6)                                    |
| 6   | The artboard's reduced options, its "diseinatzaile" line and its scan-count clause.                       | Planning (D8, D11) | Phase 2             | Resolved: full options, the line dropped, the count clause left until E5                       |
| 7   | Until plan 03 ships, a design downloaded in production isn't remembered and won't be listed in QR kodeak. | Audit              | Phases 2 to plan 03 | Resolved: accepted, before launch                                                              |

## Phase 1: Encode a link's QR code in alphanumeric mode ✅

**Description:** The payload and the encoder's mode, as pure domain and one adapter change, with the generator proved unchanged. No UI yet.

**Outside-in TDD checklist:**

- [x] Contract test (B3): `QrMatrixEncoder` against `QrcodeGeneratorEncoder` and `FixedMatrixEncoder`: either mode gives a square matrix; byte mode is the default
- [x] Unit test (B2): `QrcodeGeneratorEncoder` alone (`src/qr-code/infrastructure/__tests__/qrcode-generator-encoder.test.ts`): alphanumeric gives the sizes of B2 where byte mode gives the larger ones; the fake can't show this
- [x] Unit test (B1): `linkQrPayload`: uppercase, hyphens kept, 4 and 30 characters, every character in the alphanumeric set
- [x] Unit test (B3): a matrix of each content type's sample, encoded before and after, is equal (snapshot taken before the change)
- [x] Unit test (B1, B2): `scanner-compatibility.test.ts` gains the link payload's trap: no lowercase, no query string, so it stays alphanumeric

**To-do:**

- [x] `src/qr-code/domain/link-qr-payload.ts` with `linkQrPayload`
- [x] The mode on `QrMatrixEncoder.encode`, in `QrcodeGeneratorEncoder` and `FixedMatrixEncoder`
- [x] `designQrCode` and `exportQrCode` pass a ready payload's mode to the encoder (plan 01's payload input carries it)
- [x] A line in `docs/SCANNER_COMPATIBILITY.md` on the uppercase address: the redirect lowercases the path, and phone cameras open `HTTPS://KODE.EUS/Q/…` as a link
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 2: Design and download a link's QR code on its tab

> Design: artboard `LaburduraQr` on <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>; the cards and header of `Laburdurak` and `LaburduraOrria` for the thumbnails
> Sign-off: the QR kodea tab, a paused and a blocked link's tab, and the thumbnails on the list and the header, at 390 px and 1440 px, against the artboards; a downloaded PNG and SVG, printed or on screen, scanned with an iPhone and an Android camera, opening the link's destination through `kode.eus/q/<code>` (B4): create a link in production with a chosen code, create one on `bun run dev` with the same code, and scan the local download; the new Basque texts

**Description:** The tab and the thumbnails come alive with the default design. Over 15 files is possible: the tab frame, the two slice components, the thumbnail's two callers and their route wiring move together, because `QrSoonThumbnail` goes in the same change.

**Outside-in TDD checklist:**

- [x] Component test (B5, B6): `LinkQrDesigner`: the address line, the default design, downloads `kode-<code>.png` through the in-memory saver; disabled download and the notice when blocked; works when paused
- [x] Component test (B7): `ShortLinkCard` and `ShortLinkHeader` render the thumbnail they're given inside a link to the QR tab, with its accessible name
- [x] Component test (B7): `LinkQrThumbnail` renders its placeholder, link and name, then the SVG with the default design's colours and no frame for `linkQrPayload(code)`
- [x] Component test (B9): the QR kodeak page's "laster" title

**To-do:**

- [x] `LinkQrDesigner` and `LinkQrThumbnail` in `src/qr-code/infrastructure/ui/`
- [x] `LinkTabView` from `LinkSoonView`; the QR route composes it with `LinkQrDesigner`
- [x] Thumbnail slot on `ShortLinkCard`, `ShortLinkHeader` and the views that render them; wire `LinkQrThumbnail` through `LinksView`, `LinkPageView` and `LinkTabView`, from the routes `laburdurak/`, `laburdurak/[code]/`, `laburdurak/[code]/qr/` and `laburdurak/[code]/estatistikak/`; delete `QrSoonThumbnail`
- [x] Messages under `dashboard_link_qr_…` and the "laster" title (contract above)
- [x] If a shared component or token changes, update `design-system/` with it (README, preview) — none expected

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] With `run-app` on `bun run dev`: the screens of the sign-off, screenshotted at both widths for the pull request.

## Next step

Phase 2 is built and its checks pass; what is left is the sign-off: the screenshots and the real-phone scan (B4). Merge its pull request, then the plan is complete.
