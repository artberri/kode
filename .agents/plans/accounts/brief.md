<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: E1 · Accounts

## Description

Let people create a KODE account and sign in with their email (no passwords), keep bots and floods off the forms that send email, give signed-in people a dashboard shell to land in, and let them change their email, export their data and delete their account (GDPR). This is epic #10, the first step of the MVP that needs storage and sessions.

## Sources

- Epic: #10 — E1 · Accounts (milestone MVP)
- #11 — Magic-link sign-up and sign-in
- #12 — Turnstile on sign-up + rate limits per IP
- #14 — Dashboard shell (navigation, empty states, Basque copy)
- #13 — Account settings: email, data export (JSON), delete account
- [docs/MVP.md: Accounts](../../../docs/MVP.md#accounts), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Hosts, Auth, Data, open decision 7)
- Decision records: [0001](../../../docs/decisions/0001-self-host-everything.md) (self-host everything), [0004](../../../docs/decisions/0004-dashboard-on-subdomain.md) (dashboard on `app.kode.eus`), [0008](../../../docs/decisions/0008-app-subdomain-same-app.md) (same app, routed by host; `Origin` checks), [0009](../../../docs/decisions/0009-cloudflare-email-sending.md) (Cloudflare Email Sending), [0011](../../../docs/decisions/0011-drizzle-d1.md) (Drizzle and D1 conventions)
- [docs/research/email-provider-for-sign-in-links.md](../../../docs/research/email-provider-for-sign-in-links.md): the `send_email` binding, its limits and its error codes
- [docs/URLS.md](../../../docs/URLS.md): usernames and reserved words (deferred here, see below)

## Execution order

1. Sign-in core (#11): the decision record, and the use cases with in-memory fakes. No dependencies.
2. Sign-in adapters (#11): D1 storage and the Cloudflare email adapter. Depends on 1.
3. Sign-in pages (#11): the pages, the cookies, the dashboard guard and sign-out. Depends on 2 and on the artboards.
4. Bot protection (#12): Turnstile and rate limits on the forms from 3.
5. Dashboard shell (#14): navigation and empty states. Depends on 3 and on the artboards.
6. Settings and export (#13): the settings page, the JSON export and the re-authentication check. Depends on 5.
7. Email change and deletion (#13). Depends on 6.

The shell comes before settings so settings lands inside the navigation. Sign-in may merge before bot protection: until the Workers Paid plan, Email Sending only delivers to destination addresses verified in the Cloudflare account, so nobody outside can use the forms to send email.

## Decisions taken while planning

- **Slice and names:** a slice of its own, `src/accounts/` (settles open decision 7 for accounts). The table is `accounts`, not `users`.
- **Separate forms:** sign-up and sign-in are separate pages. Sign-up asks for the email only for now: the username comes later with #28, and accepting the terms comes with the legal pages (#45).
- **No enumeration:** both forms always answer "check your email". The email explains a mismatch: sign-up for an address that has an account sends a normal sign-in; sign-in for an address with none says so and links to sign-up. Every email says to ignore it if you didn't ask for it.
- **Link and code:** each request sends a link and a 6-digit code, in the email body, never the subject. Both belong to one email challenge: 15 minutes, used once, using either uses both. The link (32 random bytes, stored hashed) works from any browser and opens a confirm page whose button POSTs, so email scanners that open links don't use it up. The code works only in the browser that asked for it, which holds the challenge id in a host-only `HttpOnly`, `Secure`, `SameSite=Lax` cookie; it is stored as an HMAC-SHA-256 under a Worker secret; 5 wrong guesses kill the challenge. A new request for an address voids its earlier challenges.
- **Sessions:** a new session id on every sign-in, stored hashed; cookie `HttpOnly`, `Secure`, `SameSite=Lax`, host-only on `app.kode.eus`. It lasts 14 days from its last use, renewed on use, and never more than 90 days from sign-in.
- **Sender:** `no-reply@kode.eus`, sender name "KODE". Sending to real users waits for the Workers Paid plan; testing uses destination addresses verified in the Cloudflare account.
- **Bot protection:** Cloudflare Turnstile on sign-up and sign-in, with an exception record to 0001 and a CSP change on those pages only.
- **Rate limits:** per IP, 5 email requests and 20 code guesses a minute (Cloudflare's rate-limiting binding); per address, 3 requests every 15 minutes and 10 a day (counted in D1); 5 wrong guesses per challenge. A refusal reads the same whether the address has an account or not.
- **Design:** the user draws the artboards for the sign-up, sign-in, code, confirm, dashboard and settings pages first, in the page-designs canvas; each UI phase follows its artboard.
- **Sensitive actions:** changing the email and deleting the account. They pass if the session signed in within the last 10 minutes, or else with a code sent to the current address. The data export is a plain download.
- **Email change:** the current address confirms (skipped after a recent sign-in), then a link and code go to the new address; the change happens once that is confirmed, and every other session ends.
- **Delete:** the user types their email to confirm; the account is deleted at once with everything it owns, every session ends and a goodbye email goes out.
- **Export:** JSON with the account and its active sessions (no tokens or hashes). Each slice has its own export use case and `src/app/` puts them together; later slices add their parts.
- **Autopilot:** off.

## Deferred

- The username at sign-up and the 6-month hold of a deleted account's username: #28, which builds usernames.
- Accepting the terms at sign-up: #45, which builds the legal pages.
- Sending to real users: the Workers Paid plan.
