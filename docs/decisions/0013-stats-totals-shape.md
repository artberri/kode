# 0013: Keep stats totals as hourly hits and daily visitors in D1

**Status:** Accepted

Amended 2027-01-01 ([0037](0037-bio-page-button-clicks.md), plan `link-stats`):

- No foreign keys to other slices ([0031](0031-data-across-slices.md)): every row carries `account_id`, and the stats slice deletes a target's and an account's rows on their deletion events.
- `stats_hourly` also keeps `hits` in a row of kind `all`, and `stats_daily` keeps a row of kind `all` with the visitors over every kind. Hit kinds are `click`, `qr`, `button` and `view`.
- Figures per day use UTC days, for visits and visitors alike; only the hour of day, the day of week and the last 24 hours are shown in `TIME_ZONE` (`src/shared/i18n/dates.ts`).
- Each breakdown keeps its 100 commonest values per hour and the rest as "Other".
- The live view of the last 30 minutes, and its finer buckets, give way to the last 24 hours, read from the hourly totals.

Amended 2026-12-09: the table conventions are 0028's, which superseded 0011, and a bucket's `timestamp_ms` column became integer milliseconds in `INTEGER` ([0028](0028-reylo-d1.md)).

## Context

Hits on short links, dynamic QR codes and bio pages are written to Analytics Engine, and a scheduled job rolls them up into D1 every 5 minutes, replacing the recent buckets rather than incrementing them ([0007](0007-analytics-engine-stats.md)). The dashboard reads only those totals, for up to 25 months: hits over time, by hour of day and day of week, broken down by the fields [STATS_PRIVACY.md](../STATS_PRIVACY.md) lists, and unique visitors per day, which can't be summed over days. Small numbers in the region and language breakdowns are hidden. A hit's target is either a short link (kinds `click` and `qr`) or a bio page (kind `view`); a bio page button is a short link with a bio page, so its clicks are short link hits. Tables follow the conventions of [0028](0028-reylo-d1.md), and D1 bills by rows read and written.

## Decision

- **`stats_hourly`**: one row per target, hour and hit kind, with `hits` and one breakdown column per field [STATS_PRIVACY.md](../STATS_PRIVACY.md) lists (country, region, language, device type, browser, OS, in-app browser, referrer host, and the three campaign fields), each a JSON map from value to hit count (`{"ES": 12, "FR": 3}`). Bots are not counted.
- **`stats_daily`**: one row per target, day and hit kind, with `visitors`, the distinct daily visitor hashes that day. Nothing sums it over days.
- **Buckets are UTC**, the hour or day's start as Unix milliseconds in an `INTEGER` column, like the daily salts. The dashboard shifts them to the viewer's time zone on read.
- **Targets:** each row has `short_link_id` or `bio_page_id`, exactly one of them set (a `CHECK`), and an `account_id`, none a foreign key (see the amendment). SQLite treats `NULL`s as distinct in a unique index, so each target column gets its own partial unique index on (target, bucket, kind), which the job's replace relies on.
- **Rows are replaced, never incremented,** as 0007 says: the job writes whole rows for the buckets it recomputes.
- **Small numbers are hidden on read,** over the period the dashboard shows: a value under 5 hits in that period folds into "Other". Rows store every value, since what is small depends on the period.
- **Retention:** a job deletes rows older than 25 months.
- **The last 24 hours** are read from the hourly totals; there is no finer bucket.

## Alternatives considered

- **One narrow row per dimension and value** (target, hour, kind, dimension, value, hits). Breakdowns sum with plain `GROUP BY`, and a new dimension needs no migration, but a busy hour becomes dozens of rows instead of one, each costing a read on every dashboard view and a write on every run, and replacing a bucket means deleting and inserting a variable set of rows.

## Consequences

- Each recomputed bucket is one row written per target and kind, and a month of a link's totals is at most a few thousand rows read, so the job and the dashboard stay inside D1's free row allowance longer.
- Summing a breakdown over a period means merging JSON maps, in code or with `json_each`; that read code belongs to the stats slice (#39) and is tested there.
- A new breakdown field adds a nullable column, which works with the code already running ([0028](0028-reylo-d1.md)); old rows show it as unknown.
- Weekly or monthly unique visitors can't be derived, which is the privacy model's intent ([STATS_PRIVACY.md](../STATS_PRIVACY.md)).
- This holds while a busy target's hourly breakdowns stay small enough for one row; if a map grows past what a row should hold, cap it (top values plus "Other") or revisit this record.
