# 0033: Check destinations against open blocklists, imported nightly

**Status:** Accepted

## Context

A short link can send people to a phishing page, malware or a scam, so KODE refuses a destination that is known to be dangerous when a link is created or edited, and checks again later (plan 09). The first plan was Google Safe Browsing. Its free API is for non-commercial use only, and Google may reuse and share the URLs sent to it, which clashes with [0001](0001-self-host-everything.md) and with a privacy policy that sends nothing to third parties. Web Risk, its paid sibling, still sends every destination to Google.

Public blocklists solve both: the files are downloaded, and the comparison happens on our servers, so no destination, account or link leaves KODE. Their licences were read on 2026-12-19:

- **CERT Polska Warning List** (`https://hole.cert.pl/domains/v2/domains.txt`): about 132,000 phishing domains, 2.8 MB. "May be used by any user for any purpose, including commercial purposes"; no attribution.
- **phishunt.io** (`https://phishunt.io/feed.txt`): about 860 phishing URLs, many on shared hosts, refreshed every 15 minutes. CC0.
- **ShadowWhisperer BlockLists**, `Malware` and `Scam` (`https://raw.githubusercontent.com/ShadowWhisperer/BlockLists/master/Lists/`): about 27,000 and 6,000 domains, curated by hand. Unlicense.

Ruled out: URLhaus and ThreatFox (free for not-for-profit use only, with an Auth-Key since 2026-10-21), OpenPhish (non-commercial), PhishTank (no new sign-ups), and lists that aggregate those (Phishing.Database, Phishing Army, HaGeZi TIF). Infoblox (CC BY 4.0) waits: it needs a credit line.

The Workers free plan gives a cron run 10 ms of CPU, which isn't enough to parse 165,000 lines, and 100,000 D1 row writes a day, which the first import exceeds (each entry is a row and an index entry).

## Decision

- **Destinations are compared with open blocklists on our own servers,** never sent to a lookup API. Only the four feeds above are used, each because its licence allows commercial use without a credit; adding a feed needs its licence read and a line in this record's annex.
- **The jobs Worker imports the feeds each night** ([0024](0024-jobs-worker.md)), on its own cron, `30 2 * * *`, which `scheduled` tells apart from the daily jobs' by `controller.cron`. It writes to D1 only what changed (`blocklist_entries`, one row for each feed and value; `blocklist_imports`, one row for each feed). A feed that can't be downloaded or read, or that answers with fewer than half the entries it had, keeps its previous entries, and its log line says `feed-unavailable` or `feed-shrank`. The lines hold the feed and counts, never an entry.
- **A domain entry lists the domain and every host under it; a URL entry lists the pages whose path starts with its own.** A shared host (`github.io`, `pages.dev`, `sites.google.com`…) on an allowlist never matches as a whole: only a listed URL or a listed subdomain under it refuses a destination. The matching and the allowlist come with the check, in the next phase.
- **A destination whose host is an IP address, or on another URL shortener,** is refused by rules in the domain, with no list.
- **The import needs the Workers Paid plan,** and KODE stays on the free plan until launch. The code ships and is tested, but the import's cron is added to `wrangler.jobs.jsonc` on launch day, listed in [`docs/LAUNCH.md`](../LAUNCH.md). Until then the list in production is empty and only the rules apply.
- **The tests never download a feed,** and neither does `bun run dev`: locally the import runs only when its cron is fired by hand.
- **If KODE becomes a business,** a paid feed (Spamhaus, or Web Risk with its privacy cost weighed again) replaces or adds to these; it goes in [`FOLLOW_UPS.md`](../FOLLOW_UPS.md).

## Alternatives considered

- **Google Safe Browsing.** The best coverage, but non-commercial only, and every destination goes to Google.
- **Web Risk (paid).** Allowed commercially, but still sends each destination to Google, and costs per lookup.
- **Looking up each destination in a free API** (URLhaus, PhishTank). Licences exclude commercial use or sign-ups are closed, and each lookup would send the address to a third party.
- **Checking only when a link is reported.** Nothing stops a link before someone is harmed.
- **Importing on the free plan,** by spreading the first import over several nights. More code and state for a list that is empty until launch anyway.

## Consequences

- The open lists catch less than Google, and CERT Polska's aims at Polish users. Reports at `kode.eus/salatu` cover the rest.
- A list may hold a whole shared host or a legitimate domain, so a refused person can write to kaixo@kode.eus; an appeal flow is deferred.
- Lookalike domains (punycode brands) aren't caught; they need a brand list and tuning.
- The 165,000-row first import uses most of a free day's writes in one run, and a night's difference after that is small. On launch day, switching to Workers Paid comes before adding the cron.
- A feed that changes its format or address stops updating, and its log line shows it; its old entries stay.
- Nothing about a destination, an account or a link is sent to anyone: the import only downloads public files, so the privacy policy names no processor for this check.
