# 0026: Check for bots with Cloudflare Turnstile on the sign-in forms

**Status:** Accepted

## Context

The sign-up and sign-in forms send an email to whatever address is typed ([0018](0018-accounts-and-sign-in.md), [0025](0025-sign-in-by-code-only.md)). A script that posts them in a loop would spend the Email Sending quota, fill strangers' inboxes from `no-reply@kode.eus` and hurt the domain's reputation. [0009](0009-cloudflare-email-sending.md) asks for bot protection and rate limits on those forms before sending to real users. Rate limits per IP and per address (plan 04, phase 2) slow a flood down, but a botnet spread over many addresses and IPs stays under them.

Telling a person from a script in the browser takes a challenge that is hard to fake, and the hard part is the signals and the scoring behind it, which no self-hosted library matches. [0001](0001-self-host-everything.md) lets pages load only from their own origin, unless an accepted record grants an exception.

KODE already runs on Cloudflare: every request to `kode.eus` and `app.kode.eus` goes through its network, so Cloudflare already sees each visitor's IP and request. Turnstile is Cloudflare's challenge, free, with no cookies of its own and no ads profile.

## Decision

- **The sign-up and sign-in pages** (`/sortu-kontua` and `/hasi-saioa` on `app.kode.eus`) load Turnstile's script from `https://challenges.cloudflare.com` and show its widget in the form. No other page does: the code page, the dashboard and the site keep the Content Security Policy they have.
- **Only those two pages' CSP** adds `https://challenges.cloudflare.com` to `script-src` and `frame-src`. [SECURITY_HEADERS.md](../SECURITY_HEADERS.md) links this record from that row.
- **The server checks every token** with Turnstile's `siteverify` before it sends an email, behind a `BotCheck` port in the accounts slice. A request with no token, or one Cloudflare rejects, sends nothing. When `siteverify` can't be reached, the check fails: the form asks the person to try again.
- **The widget is infrastructure:** a `cloudflare_turnstile_widget` in `infra/` ([0012](0012-opentofu-infrastructure.md)), limited to `app.kode.eus`. Its site key is a Worker var that CI checks against `tofu output`, and its secret is the Worker secret `TURNSTILE_SECRET`.
- **Locally and in tests, nothing calls Cloudflare:** `bun run dev` and `bun run preview` use Turnstile's test keys, and tests use a fake `BotCheck`.

## Alternatives considered

- **ALTCHA, self-hosted proof of work.** It keeps 0001 whole, but proof of work only makes each request cost a little CPU, which a botnet pays without noticing. It tells nobody apart.
- **No challenge, rate limits only.** Nothing new to load, but a flood spread over many IPs and addresses stays under every limit, and the limits only kick in once the emails are going out.
- **hCaptcha or reCAPTCHA.** Same exception to 0001, but a third company that doesn't already see the traffic, and reCAPTCHA feeds Google's profiles.

## Consequences

- Cloudflare learns a little more about the people who sign up or in: the widget's signals from their browser, on two pages. It already sees their requests.
- Signing up or in needs JavaScript and a reachable `challenges.cloudflare.com`. Someone who blocks it can't sign in, and the form says to try again.
- Turnstile has no Basque. Its widget speaks the browser's language, or English, while everything around it stays in Basque.
- This record stops holding if KODE leaves Cloudflare, or if a page that serves user content ever needs the widget: that page needs a nonce-based CSP first.
