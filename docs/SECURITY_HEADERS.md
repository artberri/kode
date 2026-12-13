# Security headers

`next.config.ts` sends three headers with every page: a Content Security Policy (CSP), `Referrer-Policy` and `Permissions-Policy`. They are split by host ([decision 0008](decisions/0008-app-subdomain-same-app.md)): pages on `kode.eus` get the site's policy, and pages on `app.kode.eus`, the dashboard, get the dashboard's, with two more headers (see [The dashboard's headers](#the-dashboards-headers)). The rules that match each host are in `src/shared/routing/host-routing.ts`. HTTPS, HSTS and the minimum TLS version are zone settings in Cloudflare, recorded in [DEPLOYMENT.md](DEPLOYMENT.md).

The CSP is an allow-list of what the pages load today, and nothing more. Everything is self-hosted ([decision 0001](decisions/0001-self-host-everything.md)), so every source is the site's own origin, a URL scheme the page creates itself (`data:`, `blob:`), or an exception with its own accepted decision record, linked in the table's last column. It goes stale the moment a page loads something it doesn't list, so it is reviewed as part of the change that does that (see [When to review it](#when-to-review-it)).

## The site's policy

| Directive         | Value                    | Why                                                                                                                                                             | Exception                                       |
| ----------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `default-src`     | `'self'`                 | Anything not listed below comes from this origin only.                                                                                                          | —                                               |
| `script-src`      | `'self' 'unsafe-inline'` | Next.js hydrates with inline scripts, and a nonce would make every page dynamic. `'unsafe-eval'` is added under `next dev` only, for React's debugging.         | [0002](decisions/0002-unsafe-inline-scripts.md) |
| `style-src`       | `'self'`                 | Tailwind compiles to a stylesheet; no inline styles. `'unsafe-inline'` is added under `next dev` only, for its dev tools' and error overlay's `<style>` blocks. | —                                               |
| `img-src`         | `'self' data: blob:`     | `data:` for the sample QR code on the home page, `blob:` to rasterise and download exports.                                                                     | —                                               |
| `font-src`        | `'self'`                 | Fonts are self-hosted (see [ASSETS.md](../ASSETS.md)).                                                                                                          | —                                               |
| `connect-src`     | `'self'`                 | The frame text outliner fetches its font from `/fonts/`.                                                                                                        | —                                               |
| `object-src`      | `'none'`                 | No plugins.                                                                                                                                                     | —                                               |
| `base-uri`        | `'none'`                 | No `<base>` element, so it can't be injected to redirect relative URLs.                                                                                         | —                                               |
| `form-action`     | `'self'`                 | No form posts elsewhere.                                                                                                                                        | —                                               |
| `frame-ancestors` | `'none'`                 | No page may be framed, which prevents clickjacking.                                                                                                             | —                                               |

`Referrer-Policy: strict-origin-when-cross-origin` sends only the origin to other sites. `Permissions-Policy` turns off the camera, microphone, geolocation and the Topics API, which no page uses. Both hosts send these two.

## The dashboard's headers

The dashboard's policy, `dashboardContentSecurityPolicy` in `next.config.ts`, has the same directives as the site's. It is a separate list so that what the dashboard needs later never loosens the site: review each one on its own.

The sign-up and sign-in pages (`/sortu-kontua` and `/hasi-saioa` on `app.kode.eus`) load Turnstile, Cloudflare's bot check, so their policy, `botCheckContentSecurityPolicy`, adds two sources to the dashboard's. A rule after the dashboard's in `host-routing.ts` sends it on those two paths only; every other page on the app host, the code page included, keeps the dashboard's policy.

The report form at `kode.eus/salatu` loads Turnstile too, so the site has the same exception on that one path: `siteBotCheckContentSecurityPolicy` in `next.config.ts` (the dashboard's bot check policy, which equals the site's plus those two sources), sent by a rule in `host-routing.ts` for the site host only. Every other site page keeps the site's policy. [0026](decisions/0026-turnstile-bot-check.md)'s annex lists the pages.

| Directive    | Value                                                      | Why                                                                                                                                       | Exception                                     |
| ------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `script-src` | `'self' 'unsafe-inline' https://challenges.cloudflare.com` | Turnstile's script, `api.js`, which the form loads when it renders the widget (the sign-up and sign-in pages, and `/salatu` on the site). | [0026](decisions/0026-turnstile-bot-check.md) |
| `frame-src`  | `https://challenges.cloudflare.com`                        | The widget runs its challenge in a frame from the same origin.                                                                            | [0026](decisions/0026-turnstile-bot-check.md) |

The app host's pages also send:

- `Cache-Control: private, no-store`: a signed-in page is never stored by a browser or a shared cache. Next.js sends its own `private, no-cache, no-store, …` on a 404 instead, which is as strict.
- `X-Robots-Tag: noindex`: no dashboard page belongs in a search engine. The pages also say so in their `robots` metadata.

Build assets (`/_next/…`) and `public/` files on the app host get none of the dashboard's headers, so they keep their normal caching.

## The redirect Worker's headers

The redirect Worker on `kode.eus/k/*` and `/q/*` ([decision 0006](decisions/0006-redirect-worker.md)) is not the app, so `next.config.ts` sends none of its headers. `workers/redirect.ts` sets its own:

- `Cache-Control: no-store` and `X-Robots-Tag: noindex` on every answer: a redirect follows its link's state at that moment, and a short link is no page to index.
- On its 404 page only, a policy that allows nothing but the page's own inline style, by its hash: `default-src 'none'; style-src 'sha256-…'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`. The page loads no script, font or image. A change to its style changes the hash, and `workers/__tests__/redirect.test.ts` fails until the policy has the new one.

It sets no cookie, nor `Referrer-Policy`: a browser's default, `strict-origin-when-cross-origin`, sends a destination only `https://kode.eus`.

## When to review it

Review the policy, and this file, in the same change as any of these. A new source that is an exception to [0001](decisions/0001-self-host-everything.md) (another origin, or anything looser than `'self'`) needs an accepted decision record in [`decisions/`](decisions/README.md) before it is allowed.

- **A page loads something new**: a third-party script, analytics, an embed, a font, an image or an API on another origin, or a new kind of URL (`data:`, `blob:`, a worker). Add the narrowest source that works, to the narrowest directive, and add or update its row above.
- **A page serves user content**: anything a visitor wrote or uploaded and other visitors see, such as the planned bio pages (text, links, avatars) or short-link previews. Before it ships, move those pages to a nonce-based CSP (`script-src 'self' 'nonce-…' 'strict-dynamic'`) and decide where user images may come from. [Decision 0002](decisions/0002-unsafe-inline-scripts.md) no longer holds there.
- **A new route needs different rules**, for example an API route or an embeddable widget that other sites must frame. Give it its own `headers()` entry rather than loosening the site-wide one.

Never fix a violation by adding `*`, `https:` or `'unsafe-eval'` to production.

## Checking a change

`next dev` adds `'unsafe-eval'` to `script-src` and `'unsafe-inline'` to `style-src`, so check on the real Worker:

1. Run `bun run preview` and open the page with the browser console showing. For a dashboard page, start the preview with `bun run preview -- --infer-origin-from-routes=false` and open `app.kode.eus` on its port (resolve it to `127.0.0.1`, as `curl --resolve` does): without the flag, Wrangler answers every host as `kode.eus`. `bun run check:hosts` checks both hosts' headers on the Worker.
2. Go through every flow the change touches. A blocked resource logs "Refused to … because it violates the following Content Security Policy directive".
3. After the deploy, `curl -sI https://kode.eus/` and `curl -sI https://app.kode.eus/` show the headers production sends.
