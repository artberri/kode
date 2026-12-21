<!-- Board: ./board.md -->

# Plan: Extract the QR designer

**Issue:** #24 (epic #23)

## Goal

Make the generator's design options, preview and download one component, `QrDesigner`, that draws any fixed payload, so a short link's QR kodea tab (plan 02) and a bio page's QR code later reuse it. The anonymous generator looks and behaves exactly as today.

## Behaviour

- **B1.** The anonymous generator is unchanged: the same steps, controls, preview and files for the same content and design, and its existing tests pass without edits. — _proved by:_ the `qr-generator*.test.tsx` suites, unedited
- **B2.** `QrDesigner`, given a payload, shows the design options, the preview of that payload and the download, with no content step. Its sections are numbered only when its caller asks: the generator keeps "2" (Diseinua) and "3" (Deskarga), and a link's tab shows them without numbers, as `LaburduraQr` does. — _proved by:_ `qr-designer.test.tsx` "shows the design, the preview…" and "numbers its sections only when asked"
- **B3.** `QrDesigner` names each file from the base name its caller gives (`kode-<base>.<format>`) and shows the privacy line its caller gives. — _proved by:_ `qr-designer.test.tsx` "saves kode-<base>.png…" and "shows the design…"; `fixed-payload.acceptance.test.ts`
- **B4.** `QrDesigner` opens on the design its caller gives and reports each change, so a caller can keep or save it. — _proved by:_ `qr-designer.test.tsx` "opens on the given design and reports each change"

## Context

### Sources

- [brief.md](brief.md); issue #24.

### Key files

| Area         | Files                                                                                                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Generator    | [src/qr-code/infrastructure/ui/qr-generator.tsx](../../../src/qr-code/infrastructure/ui/qr-generator.tsx) (`QrGenerator`)                                                                                                                                                                                                |
| Steps        | [design-step.tsx](../../../src/qr-code/infrastructure/ui/design-step.tsx) (`DesignStep`, `useDesign`), [download-step.tsx](../../../src/qr-code/infrastructure/ui/download-step.tsx) (`DownloadStep`, `TYPE_NAMES`), [qr-preview.tsx](../../../src/qr-code/infrastructure/ui/qr-preview.tsx) (`usePreview`, `QrPreview`) |
| Use cases    | [design-qr-code.ts](../../../src/qr-code/application/design-qr-code.ts) (`designQrCode`), [export-qr-code.ts](../../../src/qr-code/application/export-qr-code.ts) (`exportQrCode`, `typeName`)                                                                                                                           |
| Other caller | [src/app/hero.tsx](../../../src/app/hero.tsx) (the home page's sample, through `designQrCode` with `QrContent`)                                                                                                                                                                                                          |
| Tests        | `src/qr-code/infrastructure/ui/__tests__/qr-generator*.test.tsx`, harness [qr-generator.harness.tsx](../../../src/qr-code/infrastructure/ui/__testing__/qr-generator.harness.tsx)                                                                                                                                        |

### Contracts

- **Component:** `QrDesigner` in `src/qr-code/infrastructure/ui/`, props: the payload as `EncodedContent` or what `designQrCode` and `exportQrCode` need for it, the file's base name, the opening design, `onDesignChange`, the privacy line as a node, the preview's accessible name, whether its sections are numbered, and the adapters (`rasterizer`, `saver`, `outliner`) as `QrGenerator` takes them. Today both use cases take `QrContent` and encode it themselves; widen them to accept a ready payload (for example `{ type: "payload", payload }` beside `QrContent`, or a separate input), without changing what they do for `QrContent`. The encoding mode stays the encoder's concern (plan 02).
- **Generated files:** unchanged for the generator (`kode-<typeName>.<format>`).
- No new message: the generator keeps its keys; callers pass their own copy.

## Open questions and risks

| #   | Question or risk                                                   | Source | Affects | Status                                                                          |
| --- | ------------------------------------------------------------------ | ------ | ------- | ------------------------------------------------------------------------------- |
| 1   | The generator numbers its steps; a link's tab has no content step. | Audit  | Phase 1 | Resolved: `QrDesigner` numbers its sections only when asked (B2)                |
| 2   | `src/app/hero.tsx` also calls `designQrCode`, with `QrContent`.    | Audit  | Phase 1 | Resolved: its path stays as is; checked by its page's tests and the screenshots |

## Phase 1: Extract the QR designer from the generator ✅

**Description:** A pure extraction behind the generator's existing tests, plus the component's own tests for a fixed payload. Plan 02 is its first caller.

**Outside-in TDD checklist:**

- [x] Component tests (B1): the existing `qr-generator*.test.tsx` suites pass unchanged
- [x] Component test (B2, B3, B4): `QrDesigner` with a fixed payload and the in-memory fakes: no content step, no step numbers unless asked, the preview names the payload, downloading PNG saves `kode-<base>.png` through `InMemoryFileSaver`, the privacy line shows, a design change reaches `onDesignChange`
- [x] Unit test: `designQrCode` and `exportQrCode` with a ready payload give the same SVG as with the `QrContent` that encodes to it

**To-do:**

- [x] Widen `designQrCode` and `exportQrCode` to take a ready payload, keeping their `QrContent` path as is
- [x] Add `QrDesigner` (`src/qr-code/infrastructure/ui/qr-designer.tsx`) from the generator's `DesignStep`, preview and `DownloadStep`, inside the same `TicketCard` layout
- [x] Make `QrGenerator` compose `ContentStep` with `QrDesigner`, the content's payload and `TYPE_NAMES` as before
- [x] Add a `QrDesigner` test harness beside `qr-generator.harness.tsx`

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] With `run-app`: the home page's generator at 390 px and 1440 px, screenshots compared with `main`'s: no visible difference. (Checked in a session on 2026-12-20, against production, which is `main`: the same at both widths, no page errors.)

## Next step

Every phase is done. Next on the board: plan 02, a short link's QR code.
