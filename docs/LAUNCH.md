# Launch checklist

What is left before KODE's short links and bio pages open to the public. Each item says why it waits, so it can be done in order on the day. Remove an item once it is done.

## Start the stats roll-up

Hits are recorded in Analytics Engine from the first visit, but the roll-up that turns them into the hourly and daily totals the dashboard reads ([0007](decisions/0007-analytics-engine-stats.md), [0013](decisions/0013-stats-totals-shape.md)) stays off: a cron run on the free plan gets 10 ms of CPU. Until it runs the totals stay empty. Analytics Engine keeps hits for three months, so the first run starts at the first whole UTC day it still holds.

Condition, before step 1: phase 2 of [`02-totals-in-d1.plan.md`](../.agents/plans/link-stats/02-totals-in-d1.plan.md) is live, so the totals are deleted with their link, with their account and after 25 months, as the privacy policy promises. Once it ships, remove this condition.

1. With the Workers Paid plan on (next section), add `*/5 * * * *` to `triggers.crons` in `wrangler.jobs.jsonc`, and `"analytics": { "binding": "ANALYTICS_SQL" }` beside `d1_databases`; run `bun run cf-typegen` and ship it through a pull request ([DEPLOYMENT.md](DEPLOYMENT.md)). `STATS_CRON` in `workers/jobs-crons.ts` must match. The binding has no local simulation, so it is not there before: `wrangler dev` would ask for a Cloudflare login.
2. Watch the first runs catch up: a run covers at most one day of hits and the next starts three hours before where it ended, so a backlog of 90 days takes a few hundred runs, about a day. Read the `stats.roll_up_hits` lines in the jobs Worker's Workers Logs: `rolled-up` with a `count`, or `error`.
3. The queries have never run against the real dataset. They follow the [Analytics SQL docs](https://developers.cloudflare.com/analytics/sql-api/datasets/): the dataset is `events.analyticsEngine.kode_hits`, and the API applies the sample weights to `count()`, so no query sums `_sample_interval`. Workers Analytics Engine datasets are adaptively sampled, which rejects exact `MIN` and `MAX` but keeps aggregate `DISTINCT` as an exception, so the visitors are `count(DISTINCT blob13) - if(countIf(isEmpty(blob13)) > 0, 1, 0)` (a hit with no visitor hash counts as a hit and as no visitor). Check the results against real visits: that `count()` matches the visits you made by hand, that the visitor count matches the distinct visitors you made, that the ISO 8601 `$from` and `$to` compare with `timestamp`, and that no answer is cut off at a row limit. Fix `analytics-engine-hit-totals-source.ts` if not.
4. Compare a link's total with visits made by hand: click it five times and scan its QR code twice, then read `stats_hourly` and `stats_daily`:

```sh
node_modules/.bin/wrangler d1 execute DB --remote --command "select kind, hits from stats_hourly order by hour_ms desc limit 6"
```

5. Measure how long a visit takes to show in the totals (the time from a visit to its row, at most the cron's 5 minutes plus Analytics Engine's ingestion delay, which is undocumented) and write it in [MVP.md](MVP.md) if it is over a few minutes.

## Switch the jobs Worker to the Workers Paid plan, and start the blocklist import and re-check

The nightly import of the open blocklists ([0033](decisions/0033-open-blocklists.md)) is built and tested, but it stays off while KODE is on the free plan: a cron run there gets 10 ms of CPU, which isn't enough to parse about 165,000 lines, and 100,000 D1 row writes a day, which its first run exceeds. Until it runs, the list is empty and a destination is checked only against the simple rules. The same cron run then re-checks the links not checked since the import (`short_links.recheck_destinations`), up to 5,000 a night, and blocks the listed ones; it does nothing, and says `no-blocklist`, when no feed was imported that night.

1. Switch the Cloudflare account to the Workers Paid plan.
2. Add `30 2 * * *` to `triggers.crons` in `wrangler.jobs.jsonc`, next to `0 3 * * *`, and ship it through a pull request ([DEPLOYMENT.md](DEPLOYMENT.md)). `BLOCKLIST_CRON` in `workers/jobs-crons.ts` must match it.
3. After the first night, read the import's log lines and the re-check's two (`blocked` and `rechecked`, each with a count) in the jobs Worker's Workers Logs: `short_links.import_blocklist_feed` has one `added`, `removed` and `kept` line for each feed, or `feed-unavailable` or `feed-shrank` for one that kept its entries. Check the row counts:

```sh
node_modules/.bin/wrangler d1 execute DB --remote --command "select feed, imported_at, entries from blocklist_imports"
```

Expect about 132,000 for `cert-pl`, 27,000 for `shadowwhisperer-malware`, 6,000 for `shadowwhisperer-scam` and 860 for `phishunt`.
