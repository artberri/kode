# Stats and privacy

KODE counts **what happened**, not **who did it**. No cookies, no fingerprinting, no IP addresses or user agents stored, and nothing that recognises a visitor beyond a single day on a single link or bio page. Within that line, the stats are as useful as we can make them.

## Red lines

- No cookies, `localStorage` or any other identifier stored on the visitor's device. Public pages on `kode.eus` (site, bio pages, redirects) set no cookies at all; the only cookie is the session cookie on `app.kode.eus`, for logged-in users. That keeps the promise checkable: open any bio page with the browser's dev tools and see no cookies.
- No fingerprinting, and no identifier that lasts longer than a day or links a visitor across links, bio pages or sites.
- No stored IP addresses, full user agents, full referrer URLs or referrer query strings. IPs are used only in memory, for rate limiting, the country and region lookup and the daily visitor hash.
- No tracking on the destination site: KODE never asks link owners to add a script, so no conversion tracking.
- No third parties: stats stay on Cloudflare, under KODE's account, and are never sold or shared.

## What is recorded per hit

| Field               | Source                                                                       | Kept as                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| link or bio page id | the URL                                                                      | as is                                                                                                                     |
| kind                | `click` (`/k/`), `qr` (`/q/`), `button` (bio page button), `view` (bio page) | as is                                                                                                                     |
| time                | server clock                                                                 | rounded to the hour in aggregates                                                                                         |
| country             | Cloudflare request data                                                      | country code                                                                                                              |
| region              | Cloudflare request data                                                      | region code with its country, first level only (`ES-PV`, Euskadi, not Gipuzkoa); no city                                  |
| language            | `Accept-Language` header                                                     | the first language's primary tag only (`eu`, `es`, `fr`, `en`)                                                            |
| device type         | user agent, parsed at the edge                                               | `mobile` / `tablet` / `desktop`                                                                                           |
| browser and OS      | user agent, parsed at the edge                                               | family only (`Safari`, `Chrome`; `iOS`, `Android`, `Windows`), no versions                                                |
| in-app browser      | user agent, parsed at the edge                                               | the app (`instagram`, `tiktok`, `facebook`, `linkedin`…) or none                                                          |
| referrer            | `Referer` header                                                             | host only, lowercased, without `www.` (`l.instagram.com`); grouped in the UI (Instagram, TikTok, WhatsApp, direct, other) |
| campaign            | `utm_source`, `utm_medium`, `utm_campaign` in the request URL                | as given, lowercased and cut to 100 characters                                                                            |
| daily visitor hash  | see [Unique visitors](#unique-visitors)                                      | the hash; it can't be linked to anyone once the day's salt is deleted                                                     |
| bot                 | user agent and Cloudflare signals                                            | flagged, and excluded from totals                                                                                         |

## Unique visitors

Counted per day, per link or bio page, the way Plausible counts them: `hash(salt_of_the_day + ip + user_agent + link_or_bio_page_id)`.

- The salt is random, made the day before and expiring by itself when its day ends (UTC). Once it's gone, nobody, KODE included, can tell which hash belongs to which visitor or link one day's hashes to another's.
- The link or bio page id in the hash means the same visitor gets a different hash on every link, so hashes can't follow anyone across links.
- So the dashboard shows "people per day", never "returning visitors" or uniques over a week or a month: those need an identifier that lasts longer than a day.

## What the dashboard shows

Totals and breakdowns of the fields above, plus figures derived from them: hits and visitors over time, hour of day and day of week, QR versus link, bio page click-through (button clicks ÷ views) and top buttons, and the last 24 hours.

**Small numbers:** a region or language breakdown hides any value with fewer than 5 hits in the selected period and adds it to "Other", so a link with few visitors can't single anyone out by where they are or what they speak.

## Retention

- Raw events: three months in Workers Analytics Engine, then gone. They can't be deleted earlier and hold no personal data.
- Aggregates: 25 months, enough to compare a month with the same month a year before. They are totals, not about any person: hits per hour and visitors per day, as [decision 0013](decisions/0013-stats-totals-shape.md) shapes them. Deleting a link, a bio page or an account deletes its aggregates.
- Daily salts: expire when their UTC day ends.

## Data location

D1, which holds the aggregates, is created in Cloudflare's EU jurisdiction. Workers Analytics Engine, which holds the raw events, and Workers KV, which holds the salts for a day, offer no jurisdiction option: say so on the privacy page. Verify per product before launch.

## Legal note

This follows the model of Plausible, Fathom and GoatCounter, and the French and Spanish data protection authorities' guidance on audience measurement without consent. Have the privacy page reviewed before launch.
