# Board: E3 · Dynamic QR

**Autopilot:** on

Epic #23. Brief: [brief.md](brief.md). Every plan runs unattended; the phases marked `Sign-off:` open pull requests that wait for the user's check.

## Plans

1. [x] `01-qr-designer.plan.md` — the generator's design, preview and download as one component for any fixed payload; the generator unchanged (#24) (depends on: —) | refactor/dynamic-qr-01-phase-1
2. [x] `02-link-qr-code.plan.md` — `HTTPS://KODE.EUS/Q/<CODE>` in alphanumeric mode, the QR kodea tab and real thumbnails, in the default design (#25) (depends on: #1) | feat/link-qr-code-phase-2
3. [x] `03-saved-qr-designs.plan.md` — versioned designs saved per link in D1, deleted with the link and the account, exported, and saved from the tab (#26) (depends on: #2) | feat/saved-qr-designs-phase-3
4. [x] `04-qr-codes-section.plan.md` — the QR kodeak list and "Sortu QR kodea"; closes #23 (depends on: #3) | feat/qr-codes-section-phase-2
