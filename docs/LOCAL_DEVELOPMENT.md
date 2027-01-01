# Local development

How to check a flow by hand on `bun run dev` and `bun run dev:jobs`: read the emails, look inside the local D1 and KV, add data the UI can't make yet, and start again from an empty database. The servers and their ports are in [AGENTS.md](../AGENTS.md#worktrees).

Run Wrangler with `bunx wrangler`: it runs the version `bun.lock` pins, on Node. Every command below uses the local copies in `.wrangler/state`, which `bun run dev`, `bun run preview` and `bun run dev:jobs` share; `--local` is Wrangler's default, but spell it out so a command never reaches production.

## Emails and sign-in codes

No email leaves your machine: the dev server writes each one to `.wrangler/tmp/email/`. The newest, with its 6-digit code:

```sh
cat "$(ls -t .wrangler/tmp/email/*/email-text/*.txt | head -1)"
```

A code is valid for 15 minutes. Deleting an account or changing its address without a new code works only within 10 minutes of signing in; after that the dashboard sends another code, to the same folder.

## Looking inside D1 and KV

```sh
bunx wrangler d1 execute DB --local --command "select id, email from accounts"
bunx wrangler d1 execute DB --local --command "select code, account_id, status from short_links"
bunx wrangler kv key list --local --binding LINKS
bunx wrangler kv key get --local --binding LINKS <code>
```

## A short link without the dashboard

Until the dashboard can create short links, add one by hand, as `CreateShortLink` would: its code, its row and its redirect entry ([0030](decisions/0030-short-link-codes.md)). Take the account's id from the `accounts` query above, and use a new UUIDv7-shaped id and code each time, since a code is never reused:

```sh
ACCOUNT_ID=<id from the accounts query>
LINK_ID=0193a1b2-0000-7000-8000-00000000e001
CODE=proba
NOW=$(date +%s)000
bunx wrangler d1 execute DB --local --command "insert into short_link_codes (id, code, created_at, updated_at) values ('$LINK_ID', '$CODE', $NOW, $NOW); insert into short_links (id, account_id, code, destination, status, created_at, updated_at) values ('$LINK_ID', '$ACCOUNT_ID', '$CODE', 'https://example.com/', 'active', $NOW, $NOW);"
bunx wrangler kv key put --local --binding LINKS "$CODE" "{\"v\":1,\"destination\":\"https://example.com/\",\"status\":\"active\",\"shortLinkId\":\"$LINK_ID\"}"
```

An `ACCOUNT_ID` no account has makes an orphaned link, which the jobs Worker's nightly reconciliation deletes ([0031](decisions/0031-data-across-slices.md)).

## Running the daily jobs

With `bun run dev:jobs` running, fire its cron and read each job's log line in its output ([0024](decisions/0024-jobs-worker.md)):

```sh
curl "http://localhost:<port>/__scheduled?cron=0+3+*+*+*"
```

## Importing the blocklists

The blocklist import has its own cron and is not in `wrangler.jobs.jsonc` until launch ([LAUNCH.md](LAUNCH.md)), so nothing runs it on its own. With `bun run dev:jobs` running, fire it by hand: it downloads the four public feeds and fills the local D1, and a second run writes almost nothing ([0033](decisions/0033-open-blocklists.md)):

```sh
curl "http://localhost:<port>/__scheduled?cron=30+2+*+*+*"
```

## Filling the stats totals with sample data

The hits can't be read locally (the Analytics SQL binding has no local simulation), so the roll-up doesn't run on `bun run dev:jobs`. To see a link's totals in the dashboard, insert rows in the local D1 for one of your links, the `short_link_id` being its `id` in `short_links` and `account_id` its owner's (`stats_hourly` has one JSON map per breakdown column, `{}` when empty):

```sh
node_modules/.bin/wrangler d1 execute DB --local --command "
insert into stats_hourly (id, account_id, short_link_id, hour_ms, kind, hits, country, created_at, updated_at)
select lower(hex(randomblob(16))), account_id, id, (unixepoch() / 3600 - 1) * 3600000, 'all', 12, '{\"ES\": 9, \"FR\": 3}', unixepoch() * 1000, unixepoch() * 1000
from short_links limit 1;
insert into stats_daily (id, account_id, short_link_id, day_ms, kind, hits, visitors, created_at, updated_at)
select lower(hex(randomblob(16))), account_id, id, (unixepoch() / 86400) * 86400000, 'all', 12, 7, unixepoch() * 1000, unixepoch() * 1000
from short_links limit 1;"
```

A row per hour, kind (`click`, `qr`, `button`, `view` or `all`) and day is what the roll-up writes: change `hour_ms` and `day_ms` for more buckets.

## Starting from an empty database

`bun run dev` and `bun run dev:jobs` apply the migrations in `reylo/migrations/` first. When a branch regenerated a migration your local D1 had already applied under another name, that step fails with "table … already exists". Delete the local D1 and apply them again; it loses every local account and link, and leaves the KV entries, which nothing reads without their rows:

```sh
rm -rf .wrangler/state/v3/d1
bun run db:migrate
```
