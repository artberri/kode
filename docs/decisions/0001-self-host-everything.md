# 0001: Self-host everything

**Status:** Accepted

## Context

KODE runs entirely in the browser and stores nothing about its visitors. Every third-party origin a page loads from (a CDN, a font service, analytics, an embed) learns who visits and when, can change what runs on the page, and can go down. The build has the same exposure: a tool that downloads plugins or code from a CDN at build time runs whatever that URL serves on the day, outside `bun.lock`, with the deploy secrets in reach.

Some tools do this by default. inlang's examples load their plugins from jsdelivr, and fonts are often linked from Google Fonts.

## Decision

- **At run time**, pages load only from their own origin. The Content Security Policy in `next.config.ts` enforces it: see [SECURITY_HEADERS.md](../SECURITY_HEADERS.md).
- **At build time**, nothing is downloaded from a CDN or another URL. Packages come from npm, pinned in `bun.lock`, and tools load their plugins from `node_modules`.
- Fonts, images and other assets are committed to the repo and listed in [ASSETS.md](../../ASSETS.md).
- Every exception, at run time or at build time, needs its own accepted decision record. The CSP row that allows it links to that record.

## Consequences

- A tool that only works with a remote plugin or script gets configured to load it from disk, or isn't adopted until an exception record is accepted.
- Adding a font or an asset means committing its file and its row in `ASSETS.md`, not linking it.
- Analytics, embeds and third-party widgets each need a record before they can ship.
- Builds are reproducible from the lockfile and the repo, and work offline once the packages are installed.
