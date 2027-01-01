# Decision records

A decision record captures one choice that is hard to reverse or easy to break by accident: what was decided, why, and what it costs. Read the records before changing what they cover, and write one when a change needs an exception to an accepted record.

## Files

One record per file, `NNNN-<kebab-title>.md`, numbered in order (`0001-self-host-everything.md`). A number is never reused, and an accepted record's decision is never rewritten: a new record supersedes it.

An accepted record can be **amended** when a later change moves or renames what it names (a module, a file, a type, a command) and the decision itself stands. Update the name in place, so a reader following the record lands on what exists, and add an `Amended` line under **Status** saying what changed and why, with a link to the record or change behind it. Anything that changes what the record decides needs a new record.

A record can end with an **annex**: the list its decision applies to, such as pages, hosts or routes, which the Decision section names as "those in the annex" instead of listing them. The annex can change in a pull request without a new record, as long as the rule in the Decision section still holds for the new entry; each change adds a dated line under the annex saying what changed and why, with a link to the change. A change that needs a different rule needs a new record.

## Sections

- **Status:** `Proposed`, `Accepted` or `Superseded by NNNN` (with a link), followed by any `Amended YYYY-MM-DD: <what changed> (<link>)` lines.
- **Context:** the situation and the forces at play, as they stood when the decision was taken.
- **Decision:** what we do, stated as a rule.
- **Consequences:** what the decision costs and enables, and the conditions under which it stops holding.
- **Annex** (optional): the list the decision applies to, followed by its `YYYY-MM-DD: <what changed and why> (<link>)` lines.

## Accepting a record

A record starts as `Proposed`. It becomes `Accepted` only when the project owner accepts it, and an exception it grants counts from then on. Until then, the code follows the records already accepted.

## Records

- [0001: Self-host everything](0001-self-host-everything.md)
- [0002: Allow inline scripts in the Content Security Policy](0002-unsafe-inline-scripts.md)
- [0003: Profiles at the root, short links under `/k/`](0003-url-structure.md)
- [0004: Dashboard on `app.kode.eus`](0004-dashboard-on-subdomain.md)
- [0005: Cookie-free stats, built in-house](0005-cookie-free-stats.md)
- [0006: Serve short links from a dedicated Worker](0006-redirect-worker.md)
- [0007: Record hits in Analytics Engine and roll them up into D1](0007-analytics-engine-stats.md)
- [0008: Serve `app.kode.eus` from the same Next.js app, routed by host](0008-app-subdomain-same-app.md)
- [0009: Send sign-in emails with Cloudflare Email Sending](0009-cloudflare-email-sending.md)
- [0010: Ship through squash-merged pull requests](0010-deploy-through-pull-requests.md)
- [0011: Drizzle for the D1 schema, migrations and queries](0011-drizzle-d1.md) (superseded by 0028)
- [0012: Manage Cloudflare resources and zone setup with OpenTofu](0012-opentofu-infrastructure.md)
- [0013: Keep stats totals as hourly hits and daily visitors in D1](0013-stats-totals-shape.md)
- [0014: Run autopilot plans unattended in GitHub Actions](0014-unattended-plan-execution.md)
- [0015: Queue factory runs in the order they start](0015-queue-factory-runs.md)
- [0016: Factory commits are the owner's, signed with a key of theirs](0016-factory-commits-as-owner.md)
- [0017: Log one line per command, with no personal data](0017-logging.md)
- [0018: Accounts in their own slice, signing in with an emailed link or code](0018-accounts-and-sign-in.md)
- [0019: Shared modules have layers, and slices may use their ports](0019-layered-shared-modules.md)
- [0020: Model the domain as immutable aggregates behind repositories](0020-immutable-aggregates-and-repositories.md)
- [0021: Publish domain events in process, awaiting their handlers](0021-in-process-domain-events.md)
- [0022: Use cases are command and query classes, wired by diod with manual registration](0022-command-query-classes-and-diod.md)
- [0023: Tests in `__tests__/`, fakes and test helpers in `__testing__/`](0023-test-folders.md)
- [0024: Run scheduled jobs in a separate jobs Worker](0024-jobs-worker.md)
- [0025: Sign in with an emailed code only](0025-sign-in-by-code-only.md)
- [0026: Check for bots with Cloudflare Turnstile on forms that act for a person](0026-turnstile-bot-check.md)
- [0027: Keep long documents in MDX, one file per language](0027-long-copy-in-mdx.md)
- [0028: Reylo for the D1 queries, plain SQL for the schema and migrations](0028-reylo-d1.md)
- [0029: A plan on a board can carry its own autopilot marker](0029-autopilot-per-plan.md)
- [0030: Keep every short-link code ever issued, and the redirect entries in KV](0030-short-link-codes.md)
- [0031: Foreign keys stay inside a slice; other slices delete an account's data on `account.deleted`](0031-data-across-slices.md)
- [0032: Build the design-system artifact from the code](0032-design-system-from-code.md)
- [0033: Check destinations against open blocklists, imported nightly](0033-open-blocklists.md)
- [0034: Keep factory transcripts as encrypted artifacts](0034-encrypted-factory-transcripts.md)
- [0035: Save a short link's QR design in the qr-code slice, versioned](0035-saved-qr-designs.md)
- [0036: Risk-gated merges for factory pull requests](0036-risk-gated-factory-merges.md)
- [0037: Count bio page button clicks with a background request](0037-bio-page-button-clicks.md)
