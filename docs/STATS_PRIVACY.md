# Stats and privacy

KODE counts **what happened**, not **who did it**. No cookies, no fingerprinting, no IP addresses stored, and only totals kept for the long term.

## What is recorded per hit

| Field               | Source                                           | Kept as                                                           |
| ------------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| link or bio page id | the URL                                          | as is                                                             |
| kind                | `click` (`/k/`), `qr` (`/q/`), `view` (bio page) | as is                                                             |
| time                | server clock                                     | rounded to the hour in aggregates                                 |
| country             | Cloudflare request data                          | country code                                                      |
| device type         | user agent, parsed at the edge                   | `mobile` / `tablet` / `desktop` only                              |
| referrer            | `Referer` header                                 | domain only, grouped (instagram, tiktok, whatsapp, direct, other) |
| bot                 | user agent and Cloudflare signals                | bots excluded from totals                                         |

## What is never recorded

- IP addresses (used only in memory for rate limiting and country lookup)
- Full user agents, full referrer URLs, query strings from the referrer
- Cookies, local storage identifiers, or any ID that follows a visitor across pages or days

## Unique visitors

Not in the MVP. If added later, use a daily rotating salt: `hash(salt_of_the_day + ip + user_agent + site)`, kept for one day only and then discarded with the salt, so visitors can't be followed across days.

## Retention

- Raw events: short-lived (the Analytics Engine retention period), then gone
- Daily aggregates: 30 days in the MVP; longer retention can come with later plans

## Public pages set no cookies

Public pages on `kode.eus` (site, bio pages, redirects) set no cookies at all. The only cookie is the session cookie on `app.kode.eus`, for logged-in users. That keeps the promise checkable: open any bio page with the browser's dev tools and see no cookies.

## Data location

Data is stored in Cloudflare's EU jurisdiction where the product supports it (D1, R2). Verify per product before launch.
