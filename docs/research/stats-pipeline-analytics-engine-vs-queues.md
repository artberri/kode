# Research: Stats pipeline, Analytics Engine with a scheduled job or Queues writing to D1

**Date:** 2026-11-30
**Status:** Feasible with caveats (recommend Analytics Engine with a scheduled job; check its data location and settle the aggregate granularity)

> Later the same day, the project widened the stats: more breakdowns, daily unique visitors and 25 months of aggregates instead of 30 days ([STATS_PRIVACY.md](../STATS_PRIVACY.md)). The findings below still hold; where they say 30 days, read 25 months.

## Summary

Issue #3 asks how hits on short links, QR codes and bio pages become the totals the dashboard shows: events written to Workers Analytics Engine and rolled up into D1 by a scheduled job, or events sent to a Queue whose consumer writes them to D1. Analytics Engine fits better on every count that matters here: writing an event costs the redirect Worker nothing (no await, no network call it waits for), its free quota matches the Workers request quota, and a job that recomputes whole time buckets is idempotent, so retries and late events can't double count. Queues on the free plan run out at about 3,300 events a day, deliver at least once (duplicates possible), and push one D1 write per event or per batch. Recommendation: Analytics Engine plus a scheduled job every few minutes that recomputes recent buckets into D1, with the dashboard reading D1 only.

## Current state

- No stats code, no Analytics Engine dataset, no Queue, no D1 and no cron trigger exist: `wrangler.jsonc` binds only `ASSETS` ([ARCHITECTURE.md](../ARCHITECTURE.md#where-the-code-is-today)).
- [0006](../decisions/0006-redirect-worker.md) puts short links and QR redirects in a dedicated redirect Worker that "writes one stats event with `ctx.waitUntil`"; bio page views come from the Next.js app.
- [0005](../decisions/0005-cookie-free-stats.md) and [STATS_PRIVACY.md](../STATS_PRIVACY.md) fix what an event holds (link or bio page id, kind, country, device type, referrer domain, bot flag; no IP, no cookie), say raw events are short-lived, and keep aggregates for 30 days in the MVP.
- [MVP.md](../MVP.md) asks for clicks over time, country, device, referrer and QR versus click per link and per bio page button, and that "stats show up within a few minutes of a click".
- [ARCHITECTURE.md](../ARCHITECTURE.md) proposes Analytics Engine plus a cron job into `stats_daily`, as open decision 4. Issues #37 (event write), #38 (bot filtering), #39 (aggregation cron), #40–#41 (stats views) and #42 (retention job) build on this choice; #7 is the D1 schema.

## Findings

### What Workers Analytics Engine offers

- **Writing:** `env.<DATASET>.writeDataPoint({ indexes, blobs, doubles })` returns at once; the runtime writes in the background, so it needs no `await` and no `waitUntil`. Up to 20 blobs, 20 doubles and one index (96 bytes at most) per data point; up to 250 data points per invocation. A dataset is created on the first write.
- **Quotas:** the free plan includes 100,000 data points written and 10,000 read queries a day, the same order as the 100,000 Worker requests a day the free plan allows; the paid plan includes far more each month. Cloudflare doesn't bill Analytics Engine yet and has said it will announce prices before it does.
- **Retention:** data is kept for three months, with no way to delete it earlier.
- **Reading:** a SQL API over HTTP (`POST /accounts/<id>/analytics_engine/sql`) with a bearer token holding the account-level "Account Analytics Read" permission. A Worker calls it with `fetch` and keeps the token as a secret. Cloudflare's October 2026 observability post announces a native SQL binding for Workers, in beta; the Analytics Engine docs don't describe it yet.
- **Sampling:** adaptive and per index value. At write time it starts only when one index value gets about 100 data points a second; at query time long ranges read a sampled copy to stay within a scan budget. Every row carries `_sample_interval`, so counts must be `SUM(_sample_interval)`, never `COUNT()`. At KODE's volumes, counts per link will be exact in practice, but the queries must be written as if they weren't.
- **Freshness:** no page states how long a written point takes to become queryable. Community use suggests seconds to a minute; it needs measuring.
- **Setup trap:** an account may need Analytics Engine enabled before a deploy with the binding succeeds, or the deploy fails with error 10089 (cloudflare-docs #29844, #21972).

### What Queues plus D1 offer

- **Free plan since February 2026:** 10,000 operations a day. Delivering one message takes three operations (write, read, delete) per 64 KB, and each retry adds a read, so the free plan carries about 3,300 events a day, a thirtieth of the Workers request quota. The paid plan includes a million operations a month, about 330,000 events, before charging per operation.
- **Delivery:** at least once, no ordering guarantee; a batch that fails is redelivered whole unless each message was acknowledged on its own. Consumers take batches of up to 100 messages or 60 seconds. Free-plan messages expire after 24 hours.
- **Sending:** `env.QUEUE.send()` is a network call that can fail, so the redirect Worker must `waitUntil` it and decide what a failure means.
- **Writing to D1:** the consumer either inserts each event (one row written per event, plus one per index) or groups a batch and upserts counters. Counters plus at-least-once delivery means a redelivered batch is counted twice unless each event carries an id that is checked, which costs more reads and writes.
- **D1 quotas:** 100,000 rows written and 5 million rows read a day on the free plan; a D1 database is single-threaded, so many small writes queue up behind each other and behind the dashboard's reads.

### The scheduled job on the Analytics Engine side

- A Cron Trigger can run as often as every minute. The free plan allows 5 cron triggers per account and 10 ms of CPU per scheduled run; the paid plan allows 30 seconds by default. Waiting on `fetch` and D1 doesn't count as CPU, but parsing a large SQL result and building the D1 batch does, so a busy job outgrows the free plan's 10 ms. Firing times aren't exact, and changes to a trigger take up to 15 minutes to apply.
- **Idempotent by design:** each run asks Analytics Engine for the totals of the current and previous few time buckets (`GROUP BY` link, bucket, kind, country, device, referrer, with `SUM(_sample_interval)`) and replaces those rows in D1 (`INSERT … ON CONFLICT … DO UPDATE SET count = excluded.count`). A late event, a missed run or a retried run is fixed by the next run, and nothing is counted twice.
- **Freshness:** a job every 5 minutes gives "within a few minutes" at 288 read queries a day, far under the free quota. One `db.batch()` counts as one D1 query, so a run stays within the free plan's 50 queries per invocation.
- **Where it runs:** a `scheduled` handler on the redirect Worker from 0006 avoids a third Worker; it needs the D1 binding and the SQL API token, which the redirect path itself doesn't. A separate small Worker keeps the redirect Worker's bindings minimal. Either way it is one cron trigger.

### Reading Analytics Engine from the dashboard directly

Analytics Engine keeps three months, longer than the 30 days of aggregates the MVP promises, so the dashboard could query it directly with no D1 stats at all. It would be the least code, but each dashboard view costs read queries against a 10,000-a-day free quota, the app would hold an account-wide analytics token, long ranges would come back sampled at query time, and any retention beyond three months would need the aggregates anyway. Worth knowing as a fallback, not as the plan.

### Privacy and data location

- Both designs store the same fields; neither stores an IP or a cookie.
- **Analytics Engine:** raw events last three months and can't be deleted, so [STATS_PRIVACY.md](../STATS_PRIVACY.md) should say "three months" instead of "short-lived", and account deletion removes the aggregates in D1 but not the raw events, which hold a link id and no personal data. Cloudflare documents no EU jurisdiction for it; with the Customer Metadata Boundary set to EU, it isn't available outside the US.
- **D1:** supports an EU jurisdiction, but only when a database is created: it can't be added later (relevant to #6).
- **Queues:** no data-location option is documented; messages live up to 24 hours (free) or up to 14 days (paid).
- **KV**, used by the redirect path, has no jurisdiction option either.

### Testing

Both designs fit the slice layout: an `EventRecorder` port for the redirect and bio page use cases (in-memory fake in tests, Analytics Engine or Queue adapter in production), and for Analytics Engine a `HitTotalsSource` port for the aggregation use case, whose fake returns totals, so the job's idempotence is tested without Cloudflare. Analytics Engine has no local emulation of its SQL API, so the real adapter is checked with a contract test against fixtures of the SQL API's JSON output.

## Known issues and risks

| Risk                                                                                                     | Severity | Mitigation                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Analytics Engine stores raw events outside any EU jurisdiction, for three months, with no delete         | Medium   | They hold no personal data (no IP, no user agent, no cookie); say so, and the three months, in the privacy page and [STATS_PRIVACY.md](../STATS_PRIVACY.md)           |
| The aggregation job outgrows the free plan's 10 ms of CPU per scheduled run                              | Medium   | Keep the SQL result small (only recent buckets, grouped in SQL); move to the paid plan when it fails, which the project is ready to do                                |
| Write or query sampling skews counts on a very busy link                                                 | Low      | Always sum `_sample_interval`; the index is the link or bio page id, so sampling only starts at about 100 hits a second on one link                                   |
| Freshness: the time before a written point is queryable is undocumented                                  | Low      | Measure it with the first deploy; the job recomputes the last few buckets, so slow ingestion only delays a count, never loses it                                      |
| Deploy fails with error 10089 because Analytics Engine isn't enabled on the account                      | Low      | Enable it in the dashboard before the first deploy; note it in [DEPLOYMENT.md](../DEPLOYMENT.md)                                                                      |
| The aggregate table's cardinality (link × bucket × country × device × referrer) blows up D1 rows written | Medium   | Settle the granularity in the D1 schema (#7): for example one row per link, day and dimension value instead of every combination, and hourly buckets only for "today" |
| Queues (if chosen): free plan exhausted at about 3,300 events a day, and duplicates on redelivery        | High     | Paid plan from day one, and an event id checked on insert                                                                                                             |

## Integration path (high level)

1. Settle the choice in a decision record (0007), and update [STATS_PRIVACY.md](../STATS_PRIVACY.md) and [ARCHITECTURE.md](../ARCHITECTURE.md) to match.
2. Decide the aggregate tables and their granularity in the D1 schema (#7), and create the D1 database in the EU jurisdiction (#6).
3. Event write (#37): an `EventRecorder` port and an Analytics Engine adapter, called from the redirect Worker and from bio page views, with the bot flag (#38).
4. Aggregation (#39): a scheduled handler every 5 minutes that recomputes recent buckets from the SQL API into D1, tested through a fake totals source; the SQL API token as a Worker secret, documented in [DEPLOYMENT.md](../DEPLOYMENT.md).
5. Stats views (#40, #41) read D1 only; the retention job (#42) deletes aggregates older than 30 days.

## Open questions

- How long does a written data point take to become queryable? Measure it once the dataset exists.
- What granularity do the aggregates need: hourly for the last day and daily after, or daily only? [STATS_PRIVACY.md](../STATS_PRIVACY.md) says time is "rounded to the hour in aggregates", while [ARCHITECTURE.md](../ARCHITECTURE.md) names the table `stats_daily`. This belongs to #7.
- Does the scheduled job live in the redirect Worker or in a Worker of its own? Decide when building #39; it doesn't change this decision.
- Will the native SQL binding for Workers (beta) cover Analytics Engine and remove the need for an API token? Recheck when building #39.
- Is three months of raw events outside an EU jurisdiction acceptable for the privacy page, given they hold no personal data? A product call for the privacy page (#45).

## Sources

- Cloudflare Analytics Engine: [Limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/), [Pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Sampling](https://developers.cloudflare.com/analytics/analytics-engine/sampling/), [FAQ](https://developers.cloudflare.com/analytics/faq/wae-faqs/), [SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/), [Get started](https://developers.cloudflare.com/analytics/analytics-engine/get-started/), [Querying from a Worker](https://developers.cloudflare.com/analytics/analytics-engine/worker-querying/)
- Cloudflare Queues: [Pricing](https://developers.cloudflare.com/queues/platform/pricing/), [Limits](https://developers.cloudflare.com/queues/platform/limits/), [Batching and retries](https://developers.cloudflare.com/queues/configuration/batching-retries/), [How Queues works](https://developers.cloudflare.com/queues/reference/how-queues-works/), [Queues on the free plan (changelog, 2026-02-04)](https://developers.cloudflare.com/changelog/post/2026-02-04-queues-free-plan/)
- Cloudflare D1: [Pricing](https://developers.cloudflare.com/d1/platform/pricing/), [Limits](https://developers.cloudflare.com/d1/platform/limits/), [Data location](https://developers.cloudflare.com/d1/configuration/data-location/)
- Cloudflare Workers: [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Limits](https://developers.cloudflare.com/workers/platform/limits/), [Data localization compatibility](https://developers.cloudflare.com/data-localization/compatibility/), [Observability post (October 2026)](https://blog.cloudflare.com/one-observability-platform/), [Observability pricing](https://developers.cloudflare.com/observability/pricing/)
- cloudflare-docs issues: #29844 (error 10089, account access to Analytics Engine), #21972 (enabling Analytics Engine)
- KODE: `wrangler.jsonc`, [MVP.md](../MVP.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [STATS_PRIVACY.md](../STATS_PRIVACY.md), [0005](../decisions/0005-cookie-free-stats.md), [0006](../decisions/0006-redirect-worker.md)
