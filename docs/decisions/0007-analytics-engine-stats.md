# 0007: Record hits in Analytics Engine and roll them up into D1

**Status:** Accepted

Amended 2027-01-01: the salt expires by itself, written a day ahead by the daily job rather than the 5-minute one; the totals are read through the Analytics SQL binding ([0037](0037-bio-page-button-clicks.md), plan `link-stats`).

## Context

Every hit on a short link, a dynamic QR code or a bio page becomes one stats event ([0005](0005-cookie-free-stats.md)), written by the redirect Worker ([0006](0006-redirect-worker.md)) or the Next.js app. The dashboard shows totals per link and per bio page and unique visitors per day, over time and broken down by the fields [STATS_PRIVACY.md](../STATS_PRIVACY.md) lists, within a few minutes of a hit ([MVP.md](../MVP.md)), and keeps the totals for 25 months. Writing an event must not slow a redirect down. Workers Analytics Engine takes writes without the caller waiting, includes as many writes a day on the free plan as the plan has requests, and keeps data for three months. Queues on the free plan carry about 3,300 messages a day and deliver at least once. The research is in [stats-pipeline-analytics-engine-vs-queues.md](../research/stats-pipeline-analytics-engine-vs-queues.md).

## Decision

- Each hit is written as one Analytics Engine data point, indexed by link or bio page id, with the fields [STATS_PRIVACY.md](../STATS_PRIVACY.md) lists and nothing else. This extends the list in [0005](0005-cookie-free-stats.md) (region, language, browser and OS family, in-app browser, referrer host, campaign, daily visitor hash) within its rules: no cookie, no IP stored, no identifier across pages or days. The write is fire-and-forget: a failed write never fails a redirect or a page.
- Unique visitors use a daily salt in KV: the daily job writes the salts for today and tomorrow ahead of time, and each salt expires by itself at the end of its UTC day (a KV `expiration`), so no job deletes it. A hit with no salt available is recorded without a hash.
- A scheduled job, every 5 minutes, asks Analytics Engine, through the Analytics SQL binding, for the totals of the current and previous few time buckets and replaces those rows in D1. It always counts with `SUM(_sample_interval)`, and it never increments a stored count, so a late, missed or repeated run leaves the totals right.
- The dashboard reads totals from D1 only, never from Analytics Engine. D1 keeps them for 25 months; a job deletes older ones.
- Event recording and the totals source are ports with in-memory fakes; Analytics Engine sits behind adapters.

## Alternatives considered

- **Queues with a consumer writing to D1.** Exact and under our control, but the free plan runs out at about 3,300 events a day, the redirect Worker must wait on a network call that can fail, and at-least-once delivery double counts a redelivered batch unless every event carries an id that is checked.
- **The dashboard querying Analytics Engine directly.** The least code, since three months of raw data outlast the 30 days promised, but every dashboard view costs read queries, the app holds an account-wide analytics token, long ranges come back sampled, and three months is shorter than the 25 months of totals the dashboard keeps.

## Consequences

- Recording a hit costs the redirect path almost nothing, and the stats keep working if D1 is down: the next run fills the gap.
- Raw events stay in Analytics Engine for three months, can't be deleted early, and aren't in an EU jurisdiction. They hold no personal data: the visitor hash can't be linked to anyone once its salt is gone. The privacy page says so.
- Unique visitors are an estimate where Analytics Engine samples, and they are per day only: a weekly or monthly figure isn't the sum of daily ones, so the dashboard doesn't show one.
- Totals are as fresh as the last run plus Analytics Engine's ingestion delay, which is undocumented and must be measured.
- The job reads through the Analytics SQL binding, and Analytics Engine enabled on the account before the first deploy.
- A busy job can outgrow the free plan's 10 ms of CPU per scheduled run; the paid plan lifts it.
- This holds while Analytics Engine keeps its free quota and three-month retention; if billing or retention changes make it a poor fit, revisit this record.
