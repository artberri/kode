# Launch checklist

What is left before KODE's short links and bio pages open to the public. Each item says why it waits, so it can be done in order on the day. Remove an item once it is done.

## Switch the jobs Worker to the Workers Paid plan, and start the blocklist import and re-check

The nightly import of the open blocklists ([0033](decisions/0033-open-blocklists.md)) is built and tested, but it stays off while KODE is on the free plan: a cron run there gets 10 ms of CPU, which isn't enough to parse about 165,000 lines, and 100,000 D1 row writes a day, which its first run exceeds. Until it runs, the list is empty and a destination is checked only against the simple rules. The same cron run then re-checks the links not checked since the import (`short_links.recheck_destinations`), up to 5,000 a night, and blocks the listed ones; it does nothing, and says `no-blocklist`, when no feed was imported that night.

1. Switch the Cloudflare account to the Workers Paid plan.
2. Add `30 2 * * *` to `triggers.crons` in `wrangler.jobs.jsonc`, next to `0 3 * * *`, and ship it through a pull request ([DEPLOYMENT.md](DEPLOYMENT.md)). `BLOCKLIST_CRON` in `workers/jobs-crons.ts` must match it.
3. After the first night, read the import's log lines and the re-check's two (`blocked` and `rechecked`, each with a count) in the jobs Worker's Workers Logs: `short_links.import_blocklist_feed` has one `added`, `removed` and `kept` line for each feed, or `feed-unavailable` or `feed-shrank` for one that kept its entries. Check the row counts:

```sh
node_modules/.bin/wrangler d1 execute DB --remote --command "select feed, imported_at, entries from blocklist_imports"
```

Expect about 132,000 for `cert-pl`, 27,000 for `shadowwhisperer-malware`, 6,000 for `shadowwhisperer-scam` and 860 for `phishunt`.
