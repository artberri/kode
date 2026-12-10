# 0030: Keep every short-link code ever issued, and the redirect entries in KV

**Status:** Proposed

## Context

A short link lives at `kode.eus/k/<code>` and `kode.eus/q/<CODE>` ([0003](0003-url-structure.md)). Its code is printed: on posters, in QR codes, in messages people forward. Once a link is deleted, anyone who still holds its code would land on whatever link takes the code next, so a code must never lead somewhere its first owner didn't choose. People may also choose their own code (4 to 30 characters of `a-z`, `0-9` and inner hyphens), beside the 6-character random ones, so two requests can race for the same code.

The redirect Worker ([0006](0006-redirect-worker.md)) reads one KV entry per code and never touches D1, so the entry's shape is a contract between two Workers that deploy apart. KV and D1 can't share a transaction.

## Decision

- **A code is issued once and never reused.** D1's `short_link_codes` holds every code ever issued, with a unique index on `code`, and keeps no owner: its `id` is the id of the link the code was issued to, and its rows are never deleted. `short_links.code` references it, also unique. Saving a new link first inserts its code (`on conflict (id) do nothing`, so saving the same link again inserts nothing), then the link: a code another link holds, or once held, breaks the unique index and the repository answers `conflict`. A code issued to a link whose row then fails to write stays taken, like every other.
- **Codes are fixed and lowercase.** A link's code never changes after it is created; chosen codes are trimmed and lowercased, and checked against the rules and the reserved codes in `src/short-links/domain/short-link-code.ts` only when issued. A code read back from storage isn't checked again, so a code reserved later still names the link that holds it.
- **One KV entry per code of a link that exists,** in the `LINKS` namespace: key the code, value the JSON `{"v":1,"destination":"…","status":"active"|"paused","shortLinkId":"…"}`. `destination` already has the link's campaign added as `utm_*` parameters, so the Worker redirects without computing anything. `v` is the version of the shape: a change the Worker can't read as it is gets a new version, and the Worker learns to read it before any entry is written with it. A deleted link has no entry.
- **D1 first, then KV.** Creating, editing, pausing and resuming write the row, then the entry; when the entry can't be written, the row goes back to how it was (a new link's row is deleted, its code staying taken) and the use case fails, so the person retries. Deleting goes the other way: the entry first, then the row.

## Alternatives considered

- **Mark deleted links instead of deleting them.** Keeps the code taken too, but leaves the destination, title and campaign of a deleted link behind, which its owner asked to delete.
- **Only the unique index on `short_links.code`.** A deleted link's code would be free again for anyone.
- **Write D1 and KV in either order without undoing.** One failed write would leave the dashboard showing a destination or a status the redirect doesn't serve.
- **Key the entry by the link's id.** The Worker would need D1 to find the id from the code, which 0006 rules out.

## Consequences

- `short_link_codes` only grows: about 50 bytes a row, negligible next to the links themselves.
- Choosing a code that was ever used answers "taken" even when no link holds it now; the dashboard can't say more without telling which codes existed.
- The Worker and the app share the entry's shape through this record; a change to it updates both, the Worker first.
- KV is eventually consistent: an edited, paused or deleted link can answer as before for up to about a minute in some locations ([0006](0006-redirect-worker.md)).
- A migration that rebuilds `short_link_codes` rebuilds `short_links` with it: Reylo drops the child table first, so the `on delete cascade` from codes to links deletes nothing (checked with a rebuild of both on a local D1, 2026-12-10).
