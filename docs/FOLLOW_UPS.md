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

Editable destinations, scan statistics, named, saved codes and a chosen short link code are in the MVP. Custom short links tied to a user (`kode.eus/izena/<slug>`) stay in [ROADMAP.md](ROADMAP.md), phase 3.

## Legal

The terms (`/baldintzak`) and the privacy policy (`/pribatutasuna`) describe a free personal project. These wait for something to change.

- **Accept the terms again after a change.** An account stores the version of the terms it accepted. When a change matters, ask each account to accept the new version on its next sign-in. Needs a terms change that calls for it; until then, the terms say changes are announced by email.
- **If KODE becomes a business.** Rewrite the terms and the privacy policy for the new controller: the LSSI's identification duties (name, tax id, address), any prices, billing and refunds, and the data billing keeps by law. In the same change, add a paid blocklist feed (Spamhaus, for example) to the open ones, and update the privacy policy's processors to match if it is a lookup API.
- **Lookalike domains.** Refuse punycode and typo-squatted brand names (`paypa1.example`): it needs a brand list and tuning, so the open blocklists and the rules don't cover it.
- **Appeal flow for a refused destination.** Today the form tells the owner to write to kaixo@kode.eus; a form that reviews false positives would replace it.
