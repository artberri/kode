# 0037: Count bio page button clicks with a background request

**Status:** Accepted

## Context

A bio page has buttons, and the stats show how many visitors click each ([STATS_PRIVACY.md](../STATS_PRIVACY.md)). A button is a short link with a bio page ([ARCHITECTURE.md](../ARCHITECTURE.md)), so the plain way to count it is to make its address `/k/<code>`, which redirects and records a `click`. That hides the destination: hovering a button, or copying its address, shows a `kode.eus` link, which visitors distrust and which looks like a tracker. The bio page builder (E4) has to pick how buttons are counted, and the kinds of hit the stats keep depend on the choice, so the stats board settles it first.

## Decision

- **D1.** A button's link is the destination's real URL, so hovering or copying it shows where it leads. A small script counts the click with a background request and records a new kind of hit, `button`. A visitor without JavaScript, or with a strict blocker, still arrives but isn't counted.
- **D2.** An owner can switch a whole page, not one button, to `/k/` addresses, which count more clicks. The page then sends no background request, so nothing is counted twice, and those visits are `click` hits. Click-through counts both kinds. E4 builds both modes, the default first.
- **D3.** A button stays a short link internally, so it keeps the destination checks and the same totals.
- **D4.** Stats are a slice of their own, `src/stats/`, with no foreign key to another slice's tables ([0031](0031-data-across-slices.md)).

## Alternatives considered

- **Every button through `/k/`.** Every click is counted, with no script, but the address shows `kode.eus/k/…` instead of the destination, and a visitor can't tell where a button leads before clicking.
- **Showing the real URL but navigating through `/k/`.** A script rewrites the address on click, so hovering shows the destination and the click is counted by the redirect. It lies about where the link goes, breaks "copy link" and middle-click, and is the behaviour link-protection tools flag.

## Consequences

- Hits have four kinds: `click`, `qr`, `button` and `view`.
- A script blocker hides some button clicks, so the default mode under-counts them; an owner who prefers complete counts switches the page to `/k/` addresses and accepts the visible `kode.eus` link.
- The bio page ships a few lines of JavaScript for the counting request, which E4 writes within the Content Security Policy ([0002](0002-unsafe-inline-scripts.md)).
- This holds while bio pages don't promise exact counts; if they do, revisit it.
