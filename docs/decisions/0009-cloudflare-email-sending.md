# 0009: Send sign-in emails with Cloudflare Email Sending

**Status:** Accepted

## Context

Sign-up and sign-in use magic links sent by email ([ARCHITECTURE.md](../ARCHITECTURE.md#auth)). The volume is small in the MVP: one email per sign-in, for a closed beta. KODE runs on Cloudflare with Cloudflare DNS and is ready to move to the Workers Paid plan. Cloudflare's Email Sending (public beta) sends from a Worker through a binding, with no API key, and sets up SPF, DKIM and DMARC for a domain on Cloudflare DNS; on the paid plan it reaches any address and includes enough monthly volume for the MVP. It documents no data location. Lettermint, a Dutch provider, keeps email data only in the EU through an HTTP API. US providers (Resend, Postmark) store data in the US. The research is in [email-provider-for-sign-in-links.md](../research/email-provider-for-sign-in-links.md).

## Decision

- Sign-in emails go through Cloudflare Email Sending, from the app's Worker through a `send_email` binding.
- The use case depends on a port in the accounts slice, with an in-memory fake for tests; the Cloudflare binding is one adapter. Nothing outside the adapter knows the provider.
- Emails are plain: Basque text and simple HTML, no images, no tracking pixels, no link tracking.
- "Email preview" is off for the sending domain, so sign-in links don't sit in Cloudflare's dashboard.
- Turnstile and rate limits per IP and per address guard every request that sends an email.

## Alternatives considered

- **Lettermint.** Dutch, EU-only processing and storage, no tracking imposed, managed DKIM; but another processor, an API token to keep, and its free 300 emails a month run out quickly when every sign-in sends an email, so it means a paid plan from the start.
- **AhaSend.** Dutch, EU-hosted, 1,000 free emails a month, open tracking off by default; click tracking's default isn't documented.
- **MailPace.** EU-hosted and never tracks opens or clicks, by design; paid from the first real users.
- **Brevo.** French, EU-hosted, with the largest free volume, but transactional emails carry open pixels and click tracking that can only be anonymised, not turned off below the Enterprise plan; a sign-in link would pass through its redirect domain.
- **Resend or Postmark.** Mature and well documented, but account data and logs stay in the US.

## Consequences

- No new vendor or secret; the mail DNS records for `kode.eus`, missing today, come with onboarding.
- Sending to real users needs the Workers Paid plan, and the service is in beta: if it changes for the worse, switching is one adapter. The fallbacks are Lettermint and MailPace (paid, EU-only, no tracking) and AhaSend (free up to 1,000 a month, once its click tracking is confirmed off). All three would also allow the privacy page to promise EU-only email.
- The privacy page can't say email is processed only in the EU.
- A new account starts with a small daily quota; ask for more before opening sign-up widely.
