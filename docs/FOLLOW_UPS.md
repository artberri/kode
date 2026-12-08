# Follow-ups

Work we want later but can't do now, usually because it needs a backend (storage, a redirect or hosted pages). The QR code generator runs entirely in the browser; the MVP ([MVP.md](MVP.md)) adds a backend for short links and bio pages, and what it covers is no longer listed here. Each entry says what it needs, so it can be picked up when that piece exists.

Remove an entry once it ships, becomes a plan in `.agents/plans/`, or joins the MVP scope.

## QR code types that need a backend

Static QR codes hold their content directly. These types need something hosted behind the code.

- **PDF, image and video.** Upload the file, host it and encode its URL. Needs file storage (R2) and an upload flow with size limits and abuse handling. Until then, a user who hosts the file elsewhere can use the website type.
- **App link that picks the store.** One code that sends iOS to the App Store and Android to Google Play. Needs a redirect that reads the user agent: a short link from the URL shortener.
- **Event page.** A hosted page with a cover image, programme, organiser and ticket link. The static event type (`VEVENT`, add to calendar) doesn't need it.
- **Rich vCard page.** A hosted contact page with a photo, logo and social links. The static vCard type covers the contact data itself.
- **Feedback form.** A hosted form that collects reviews or comments, with somewhere to store them. A link to an existing review page (Google, for example) already works as a static link.
- **Payments page.** A hosted page that takes payments. Static options (a payment link, or an EPC/SEPA transfer QR) need no backend.

## Dynamic QR codes

Editable destinations, scan statistics and named, saved codes are in the MVP.

- **Custom short link** (the competitor's "enlace corto personalizado" switch). Not in the MVP, which uses random codes; [ROADMAP.md](ROADMAP.md) has custom short links tied to a user (`kode.eus/izena/<slug>`) in phase 3.

## Legal

The terms (`/baldintzak`) and the privacy policy (`/pribatutasuna`) describe a free personal project. These wait for something to change.

- **Accept the terms again after a change.** An account stores the version of the terms it accepted. When a change matters, ask each account to accept the new version on its next sign-in. Needs a terms change that calls for it; until then, the terms say changes are announced by email.
- **If KODE becomes a business.** Rewrite the terms and the privacy policy for the new controller: the LSSI's identification duties (name, tax id, address), any prices, billing and refunds, and the data billing keeps by law. In the same change, move the link check from the Google Safe Browsing API, which is free for non-commercial use only, to Google's paid Web Risk API, and update the privacy policy's processors to match.
