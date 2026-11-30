# 0005: Cookie-free stats, built in-house

**Status:** Accepted

## Context

Stats are core to the product, and privacy is part of what KODE promises: no ads, no selling data, nothing collected beyond what's needed.

## Decision

KODE builds its own minimal stats: one event per hit with link or bio page id, kind, country, device type, referrer domain and bot flag. No cookies, no IP stored, no cross-page or cross-day identifiers. Raw events are short-lived; daily aggregates are kept. Details: [STATS_PRIVACY.md](../STATS_PRIVACY.md).

## Alternatives considered

- **Google Analytics or similar.** Breaks the privacy promise and needs a cookie banner.
- **Plausible or Umami.** Good privacy models, but built for websites rather than per-link stats, and an extra service to run or pay for. Their approach (daily rotating salt for unique visitors) is reused if uniques are added.

## Consequences

- Fewer metrics than tracking-based tools: no visitor journeys, no long-term unique visitors.
- No cookie banner needed on public pages.
- The stats pipeline is part of the codebase and must be tested and monitored.
