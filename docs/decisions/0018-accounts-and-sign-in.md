# 0018: Accounts in their own slice, signing in with an emailed link or code

**Status:** Accepted; superseded in part by [0025](0025-sign-in-by-code-only.md) (the link)

## Context

KODE's MVP needs accounts: short links, bio pages and stats each belong to someone ([MVP.md](../MVP.md#accounts)). [ARCHITECTURE.md](../ARCHITECTURE.md) left open where accounts live in the code (open decision 7) and sketched the table as `users`. Sign-in has no passwords: [0009](0009-cloudflare-email-sending.md) sends the emails through Cloudflare Email Sending, and the dashboard and its session cookie live on `app.kode.eus` ([0004](0004-dashboard-on-subdomain.md), [0008](0008-app-subdomain-same-app.md)).

A magic link alone has known traps. Email scanners open links before the person does and can use them up. A link opened on another device than the one that asked signs in the wrong browser, and typing a long link by hand is not an option. A sign-up form that answers "this address already has an account" tells anyone which addresses are customers. And whatever the email carries is a credential for as long as it is valid, so it must be short-lived, single-use and never stored as sent.

## Decision

- **Slice and names:** accounts are a slice of their own, `src/accounts/`, with domain, application and infrastructure layers like the others. This settles open decision 7 for accounts; where stats live stays open. The table is `accounts`, and other tables point at it with `account_id`.
- **Separate forms, no enumeration:** sign-up and sign-in are separate pages, each asking only for an email address. Both always answer "check your email", whatever the account state; the email explains a mismatch. Sign-up for an address that has an account sends a normal sign-in email saying so; sign-in for an address with none sends an email saying there is no account, with a link to sign up and no code. Every email says whoever didn't ask for it can ignore it.
- **Addresses** are trimmed and lowercased, and must be ASCII (an internationalised domain goes in as punycode); anything else is refused before an email goes out.
- **Email challenge:** each request makes one challenge holding a link and a 6-digit code, both in the email body, never in the subject. It is valid 15 minutes and used once: completing it by either the link or the code uses up both. A new request for an address voids every earlier challenge for it.
    - **The link** carries 32 random bytes, stored as a SHA-256 hash. It works from any browser, and opens a confirm page whose button POSTs, so a scanner that only opens the link uses nothing up.
    - **The code** works only in the browser that asked for it, which holds the challenge id in a host-only `HttpOnly`, `Secure`, `SameSite=Lax` cookie. It is stored as an HMAC-SHA-256 under a Worker secret, since a 6-digit code's plain hash is guessed offline in a moment, and compared in constant time. Spaces and dashes in a typed code are ignored. Five wrong codes kill the challenge, link included.
    - A failure reads the same to the person whether the challenge was wrong, expired, used or dead; the log line says which ([0017](0017-logging.md)).
- **Sessions:** completing a challenge creates the account on sign-up (or signs into it, when the address got one meanwhile) and starts a session with a fresh random id, ending any session the browser already held. The id is stored only as a hash. The cookie is `HttpOnly`, `Secure`, `SameSite=Lax` and host-only on `app.kode.eus`. A session lasts 14 days from its last use, renewed on use at most once a day, and never more than 90 days from sign-in. Signing out ends that session only.
- **Recent sign-in:** a session remembers when it signed in. Sensitive actions (changing the email, deleting the account) pass when that was within the last 10 minutes, and otherwise ask for a code sent to the current address.
- **Sender:** `no-reply@kode.eus`, sender name "KODE".

## Alternatives considered

- **One form for sign-up and sign-in.** Fewer pages, but the page must either say whether the address has an account, which enumerates accounts, or create accounts silently on sign-in, which makes a typo a new account. Two forms with a mismatch explained by email keep both clear.
- **Sign in when the link is opened (a GET).** One click fewer, but mail scanners and link previews open links first and would use the challenge up, or sign in a scanner's browser. The confirm page costs one click.
- **A code only.** Works on any device and survives scanners, but a person reading the email on the device they asked from wants to click. The link costs nothing extra: both belong to one challenge.
- **A link only.** No code to type, but no way to sign in when the email is read on another device than the browser that asked.
- **Long-lived sessions without a cap, or short ones without renewal.** The first leaves a stolen cookie working forever; the second signs people out mid-week. 14 days idle and 90 days at most is the middle.
- **`users` as the table name.** The common choice, but the domain calls the concept an account (the glossary's _Kontua_), and the slice, the code and the table should say the same word.

## Consequences

- No passwords to store, reset or leak; the inbox is the only credential, so an attacker with someone's email owns their KODE account.
- Each email is valid 15 minutes, so slow delivery means asking again; a new request voids the old one, so only the latest email works.
- The code needs a Worker secret for the HMAC; losing or rotating it only voids the challenges in flight.
- Used and expired challenges and sessions pile up in D1 unless a job deletes them.
- Every request sends an email, so the forms need Turnstile and rate limits per IP and per address before sign-up opens widely ([0009](0009-cloudflare-email-sending.md)); until the Workers Paid plan, emails reach only addresses verified in the Cloudflare account.
- A sign-in on a shared computer ends only by signing out or by the 14-day idle limit; there is no "sign out everywhere" yet, beyond changing the email, which ends every other session.
