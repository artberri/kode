# 0031: Foreign keys stay inside a slice; other slices delete an account's data on `account.deleted`

**Status:** Accepted

## Context

Every slice keeps its tables in the one D1 database, and most of what they hold belongs to an account: short links now, bio pages, QR designs and abuse reports later. Inside the accounts slice, sessions and email challenges reference `accounts` `on delete cascade`, so deleting an account deletes them in the same statement.

Doing the same across slices would tie them together where the architecture keeps them apart ([AGENTS.md](../../AGENTS.md#architecture)): a short link's row would depend on the accounts slice's table, a migration of `accounts` could rebuild or cascade into other slices' tables, and a slice could never move to its own database. A cascade also reaches only D1: a short link's redirect entry lives in KV, and an avatar will live in R2, and neither can be deleted by a foreign key.

[0021](0021-in-process-domain-events.md) gives slices a way to react to each other without importing each other, in process, with no retry: "what must not be left behind gets a sweep in the jobs Worker". A Worker invocation can make at most 1,000 KV operations, and an account can hold up to 1,000 links.

## Decision

- **Foreign keys stay inside a slice.** A table may reference another table of its own slice, and cascade with it; it never references another slice's table. An owned row keeps its owner's id in an `account_id` column, indexed, with no foreign key.
- **Deleting an account publishes `account.deleted`** (`{ type: "account.deleted", accountId, occurredAt }`, in `src/shared/events/`) once the accounts slice has deleted its own rows. No aggregate survives the deletion to carry the event, so `DeleteAccount` publishes it itself.
- **Each slice that holds an account's data handles `account.deleted`** with a command of its own that deletes all of it, D1 rows and KV entries or R2 objects alike, and is safe to run twice. `src/app/` maps the event to the handlers. The short-links slice's is `DeleteAccountShortLinks`: it removes up to 500 links a run, each link's redirect entry first, then the rows in one query.
- **A failed handler doesn't undo or fail the account's deletion.** The publisher logs it and runs the next handler; the person sees their account deleted.
- **A nightly reconciliation in the jobs Worker** deletes what a failed or partial handler left: each slice lists the accounts that own its data, asks the accounts slice which of them still exist (`ListExistingAccounts`), and deletes the data of the rest, within a budget per run that keeps the Worker under its limits (500 short links in all, for short links).

## Alternatives considered

- **Foreign keys to `accounts` from every slice, `on delete cascade`.** One statement deletes the rows, but it couples every slice's schema to the accounts table, and it still leaves the KV and R2 data behind, so each slice would need a clean-up anyway.
- **The accounts slice deletes the other slices' data.** It would have to know every slice and its storage: the dependency the slices exist to avoid.
- **A transactional outbox with Cloudflare Queues** ([0021](0021-in-process-domain-events.md)). Retries a failed handler without waiting for the night, at the cost of a table, a consumer and a queue; the reconciliation is enough while a leftover lasts a day at most.
- **Only the reconciliation, no event.** Simpler, but a person's links would keep redirecting for up to a day after they deleted their account.

## Consequences

- A slice's tables can change, or move, without touching another slice's.
- The database doesn't guarantee that an owned row has an owner: a short link can outlive its account until a handler or the reconciliation deletes it. Nothing reads links by an account that doesn't exist, since only a signed-in owner reaches them.
- Deleting an account takes as long as its handlers do: an account with many links waits for up to 500 KV deletions before the answer.
- An account with more than 500 links, or whose handler failed, loses the rest within a night, or a few nights for many such accounts; the privacy policy says so.
- Each new slice that stores an account's data adds a handler, a line of wiring in `src/app/`, its part of the reconciliation, and its part of the data export.
