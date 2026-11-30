# Research: Email provider for sign-in links

**Date:** 2026-11-30
**Status:** Feasible with caveats (recommend Cloudflare Email Sending behind a port; it is in beta and documents no data location)

## Summary

Issue #5 asks which service sends KODE's sign-in emails (magic links). Cloudflare's Email Sending, in public beta, sends from a Worker through a binding with no API key, sets up the domain's mail records itself because `kode.eus` already uses Cloudflare DNS, and adds no new company to the list of processors. Its limits for the MVP are that it needs the Workers Paid plan to reach any address, that it is still in beta, and that it says nothing about where data is kept. Lettermint, a Dutch provider that stores data only in the EU, is the best fallback. Recommendation: Cloudflare Email Sending behind an `EmailSender` port, so a switch to Lettermint is one adapter.

## Current state

- No email is sent today, and the repo has no mail code or dependency. [ARCHITECTURE.md](../ARCHITECTURE.md#auth) plans magic links (short-lived, single-use, stored hashed in D1) and Turnstile on sign-up, and lists the email provider as an open decision.
- `kode.eus` is on Cloudflare DNS with no MX, SPF or DMARC record (`dig`, 2026-11-30), so anyone can send mail claiming to be from it today.
- Sign-in lives on `app.kode.eus` in the same Next.js app ([0008](../decisions/0008-app-subdomain-same-app.md)); issue #11 builds sign-up and sign-in, #12 adds Turnstile and rate limits.
- Expected volume in the MVP: one email per sign-in or sign-up, for a closed beta (#52), so hundreds to low thousands a month.
- The project is ready to move to the Workers Paid plan when a feature needs it.

## Findings

### Cloudflare Email Sending

- **Status and plan:** public beta. On the free plan it only sends to destination addresses verified in the account; any other recipient needs Workers Paid. The paid plan includes 3,000 emails a month per account, then charges per thousand; sends to verified addresses are free and don't count.
- **From a Worker:** a `send_email` binding (`env.EMAIL.send({ to, from, subject, html, text, headers })` returns a `messageId`), with no API key to store or rotate. A REST API and SMTP exist too. Errors are thrown with a `code` (`E_RECIPIENT_SUPPRESSED`, `E_DAILY_LIMIT_EXCEEDED`…).
- **Domain:** requires Cloudflare DNS, which KODE has. Onboarding a domain adds the SPF, DKIM and bounce MX records under a `cf-bounce` subdomain and a DMARC record at `_dmarc`.
- **Limits:** new accounts start with an unstated, "conservative" daily quota that grows with good sending; 50 recipients per email; custom headers from an allowlist.
- **Bounces and complaints:** suppressed automatically per account or sending domain (hard bounces 7 days or for good, complaints for good, soft bounces 24 hours).
- **Logs:** a dashboard activity log over up to 30 days; message previews kept about seven days when "Email preview" is on, which it is by default for a new domain. A sign-in email holds a live link, so turn previews off.
- **Local development:** `wrangler dev` uses a local simulator unless the binding is marked remote.
- **Data location:** none documented. Cloudflare already processes every request to KODE, so this adds no new processor, but the privacy page can't say "in the EU" for email.

### Lettermint (EU alternative)

- Dutch company, "processes and stores your email data only in the EU, on our own infrastructure", ISO 27001, a data processing agreement on every plan.
- HTTP API (`POST https://api.lettermint.co/v1/send` with a token header) usable from a Worker with `fetch`, plus SMTP.
- Managed DKIM with key rotation, webhooks and bounce notifications on every plan; messages kept 28 days, analytics 90 days without recipient addresses.
- Free plan: 300 emails a month and one domain: enough for development, but not for real use when every sign-in sends an email (50 users signing in four times a month already use 200); paid plans start at 10,000 a month. Sandbox mode (no real delivery) only on paid plans.
- Adds a processor and an API token as a Worker secret.

### Brevo (EU alternative)

- French company (Brevo SAS); data on its own servers in France and Germany (OVH) and on Google Cloud in Belgium, ISO 27001. The controller can be Brevo Inc. for North American accounts, and a third-party review flags at least one US subprocessor: check the list before relying on "EU only".
- HTTP API (`POST https://api.brevo.com/v3/smtp/email` with an `api-key` header), usable from a Worker with `fetch`, plus SMTP.
- Free plan: 300 emails a day, transactional and marketing combined, about 9,000 a month: the most generous free volume of the options here.
- **Tracking is the problem.** Transactional emails get open pixels and click tracking by default. The API only anonymises them per recipient (`contactPixelTrackingConsent: false`) or account-wide in the settings, and turning tracking off entirely is "upon request and for Enterprise customers". Click tracking rewrites links through Brevo's redirect domain, so a sign-in link, which carries a single-use token, would pass through and be logged by a third party, and a tracking pixel contradicts [STATS_PRIVACY.md](../STATS_PRIVACY.md)'s red lines.
- A marketing suite with shared IPs whose reputation is shared with other senders; useful later for newsletters, more than KODE needs for sign-in mail.

### More tracking-free options with a free plan

| Provider            | Company, data                                                        | Free volume              | Tracking                                                                                      | Notes                                                                     |
| ------------------- | -------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| AhaSend             | Dutch; own servers in Germany and Finland                            | 1,000 a month            | Open tracking off by default, switchable per message; click tracking's default not documented | REST API with a bearer token; logs 1–7 days on the free plan              |
| Nuntly              | EU hosting; company country not stated                               | 3,000 a month, 100 a day | Open and click tracking on every plan; no documented way to turn them off                     | REST API                                                                  |
| Mailjet (Sinch)     | Swedish group with US entities; EU or US hosting, chosen per account | 6,000 a month, 200 a day | Tracking on; "anonymous tracking" only from the first paid plan                               | Mailjet logo on free emails; a per-message switch isn't in the guide read |
| Mailtrap            | —                                                                    | 4,000 a month, 150 a day | Not documented for the free plan                                                              | Logs 3 days                                                               |
| MailPace            | UK company, EU hosting                                               | 100 a month (on request) | Never tracks opens or clicks, by design                                                       | Transactional only; the cleanest fit, but paid from the first real users  |
| SMTP2GO, MailerSend | —                                                                    | 1,000 and 500 a month    | Tracking on                                                                                   | Too small or tracked                                                      |

Cloudflare Email Sending has no open or click tracking either, and its 3,000 a month come with the Workers Paid plan the project is moving to anyway.

### Others considered

- **Resend:** a sending region in Ireland, but "all account data, including email metadata, logs, and API records, is stored in the United States".
- **Postmark:** data in the US with "no plans to add servers in the EU"; message content and metadata kept 45 days.
- **Scaleway Transactional Email (France):** an EU company with an HTTP API; its docs couldn't be read for this report (the site refused automated requests), so it is an untested fallback.
- **Amazon SES, SendGrid, Mailgun:** US companies, some with EU regions; more setup than the above for no gain at this volume.

### Fit with the project

- [0001](../decisions/0001-self-host-everything.md) governs what pages load in the browser; a server-side email API isn't covered by it.
- A port, `EmailSender` (or `SignInLinkSender`, named for what the use case needs), lives in the accounts slice's `application/`, with an in-memory fake that records messages for acceptance tests. The Cloudflare adapter wraps the binding; a Lettermint adapter would wrap `fetch`.
- The email's copy is Basque, in `messages/eu.json`, rendered as plain text and simple HTML with no images or tracking pixels, and no link tracking (Cloudflare doesn't rewrite links; Lettermint's tracking would stay off).
- Sign-in emails are triggered by anyone typing an address, so Turnstile and rate limits (#12) also protect the sending quota and reputation.

## Known issues and risks

| Risk                                                                 | Severity | Mitigation                                                                                                              |
| -------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| Email Sending is in beta: behaviour or terms change                  | Medium   | The `EmailSender` port keeps the provider to one adapter; Lettermint as the tested fallback                             |
| A new account's undocumented daily quota is too low on a busy day    | Low      | Closed beta volumes; request an increase before opening sign-up; `E_DAILY_LIMIT_EXCEEDED` shown as a clear Basque error |
| No documented data location for email                                | Low      | Say so on the privacy page; switch to Lettermint if EU-only processing becomes a promise                                |
| Sign-in links sit in the dashboard's message previews for seven days | Medium   | Turn "Email preview" off for the sending domain; links are single-use and short-lived anyway                            |
| Free plan sends only to verified addresses                           | Low      | Fine for development; the paid plan before the first real user                                                          |
| Abuse: someone triggers sign-in emails to strangers                  | Medium   | Turnstile and per-IP and per-address rate limits (#12)                                                                  |
| `kode.eus` has no SPF or DMARC today, so it can be spoofed           | Medium   | Onboarding adds them; review the DMARC policy, and add a null SPF/DMARC for any subdomain that never sends              |

## Integration path (high level)

1. Settle the choice in a decision record (0009).
2. Move to Workers Paid when sign-in is built; onboard `kode.eus` (or a sending subdomain) in Email Sending, check the DNS records it adds, and turn message previews off. Record the steps in [DEPLOYMENT.md](../DEPLOYMENT.md).
3. In the accounts slice: the `EmailSender` port, its fake, and the sign-in use case's acceptance test (#11).
4. The Cloudflare adapter on the `send_email` binding, the Basque email copy, and a check on a real inbox that it lands outside spam (Gmail, Outlook, a Basque university or company domain).

## Open questions

- Send from `kode.eus` itself (`ez-erantzun@kode.eus`?) or a subdomain such as `posta.kode.eus`? A subdomain keeps sign-in mail's reputation apart from anything else later.
- Is "no documented data location" acceptable for the privacy page, or should EU-only email be part of the promise from the start (Lettermint)?
- When will Email Sending leave beta, and will the included volume change?

## Sources

- Cloudflare Email Service: [Overview](https://developers.cloudflare.com/email-service/), [Send emails](https://developers.cloudflare.com/email-service/get-started/send-emails/), [Workers API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [Limits](https://developers.cloudflare.com/email-service/platform/limits/), [Pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [Suppressions](https://developers.cloudflare.com/email-service/concepts/suppressions/), [Logs](https://developers.cloudflare.com/email-service/observability/logs/)
- Lettermint: [Home](https://lettermint.co), [Pricing and features](https://lettermint.co/pricing)
- AhaSend: [Home](https://ahasend.com), [Pricing](https://ahasend.com/pricing), [Open tracking](https://ahasend.com/docs/tracking/open-tracking); Nuntly: [Home](https://nuntly.com), [Pricing](https://nuntly.com/pricing); Mailjet: [Pricing](https://www.mailjet.com/pricing/), [Privacy notice](https://www.mailjet.com/legal/privacy-policy/); MailPace: [Home](https://mailpace.com), [Pricing](https://mailpace.com/pricing), [Docs](https://docs.mailpace.com/); web search results for Mailtrap, SMTP2GO and MailerSend free plans
- Resend: [Regions](https://resend.com/docs/dashboard/domains/regions); Postmark: [EU privacy](https://postmarkapp.com/eu-privacy); Brevo: [Send a transactional email](https://developers.brevo.com/docs/send-a-transactional-email), help center articles on data hosting, the free plan's daily limit and transactional tracking settings, and the API changelog (July 2026, `contactPixelTrackingConsent`)
- KODE: [ARCHITECTURE.md](../ARCHITECTURE.md), [0001](../decisions/0001-self-host-everything.md), [0008](../decisions/0008-app-subdomain-same-app.md), DNS records of `kode.eus`
