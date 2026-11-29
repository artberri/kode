# Security headers

`next.config.ts` sends three headers with every page: a Content Security Policy (CSP), `Referrer-Policy` and `Permissions-Policy`. HTTPS, HSTS and the minimum TLS version are zone settings in Cloudflare, recorded in [DEPLOYMENT.md](DEPLOYMENT.md).

The CSP is an allow-list of what the pages load today, and nothing more. Everything is self-hosted ([decision 0001](decisions/0001-self-host-everything.md)), so every source is the site's own origin, a URL scheme the page creates itself (`data:`, `blob:`), or an exception with its own accepted decision record, linked in the table's last column. It goes stale the moment a page loads something it doesn't list, so it is reviewed as part of the change that does that (see [When to review it](#when-to-review-it)).

## The policy

| Directive         | Value                    | Why                                                                                                                                                     | Exception                                       |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `default-src`     | `'self'`                 | Anything not listed below comes from this origin only.                                                                                                  | —                                               |
| `script-src`      | `'self' 'unsafe-inline'` | Next.js hydrates with inline scripts, and a nonce would make every page dynamic. `'unsafe-eval'` is added under `next dev` only, for React's debugging. | [0002](decisions/0002-unsafe-inline-scripts.md) |
| `style-src`       | `'self'`                 | Tailwind compiles to a stylesheet; no inline styles.                                                                                                    | —                                               |
| `img-src`         | `'self' data: blob:`     | `data:` for the sample QR code on the home page, `blob:` to rasterise and download exports.                                                             | —                                               |
| `font-src`        | `'self'`                 | Fonts are self-hosted (see [ASSETS.md](../ASSETS.md)).                                                                                                  | —                                               |
| `connect-src`     | `'self'`                 | The frame text outliner fetches its font from `/fonts/`.                                                                                                | —                                               |
| `object-src`      | `'none'`                 | No plugins.                                                                                                                                             | —                                               |
| `base-uri`        | `'none'`                 | No `<base>` element, so it can't be injected to redirect relative URLs.                                                                                 | —                                               |
| `form-action`     | `'self'`                 | No form posts elsewhere.                                                                                                                                | —                                               |
| `frame-ancestors` | `'none'`                 | No page may be framed, which prevents clickjacking.                                                                                                     | —                                               |

`Referrer-Policy: strict-origin-when-cross-origin` sends only the origin to other sites. `Permissions-Policy` turns off the camera, microphone, geolocation and the Topics API, which no page uses.

## When to review it

Review the policy, and this file, in the same change as any of these. A new source that is an exception to [0001](decisions/0001-self-host-everything.md) (another origin, or anything looser than `'self'`) needs an accepted decision record in [`decisions/`](decisions/README.md) before it is allowed.

- **A page loads something new**: a third-party script, analytics, an embed, a font, an image or an API on another origin, or a new kind of URL (`data:`, `blob:`, a worker). Add the narrowest source that works, to the narrowest directive, and add or update its row above.
- **A page serves user content**: anything a visitor wrote or uploaded and other visitors see, such as the planned bio pages (text, links, avatars) or short-link previews. Before it ships, move those pages to a nonce-based CSP (`script-src 'self' 'nonce-…' 'strict-dynamic'`) and decide where user images may come from. [Decision 0002](decisions/0002-unsafe-inline-scripts.md) no longer holds there.
- **A new route needs different rules**, for example an API route or an embeddable widget that other sites must frame. Give it its own `headers()` entry rather than loosening the site-wide one.

Never fix a violation by adding `*`, `https:` or `'unsafe-eval'` to production.

## Checking a change

`next dev` adds `'unsafe-eval'`, so check on the real Worker:

1. Run `bun run preview` and open the page with the browser console showing.
2. Go through every flow the change touches. A blocked resource logs "Refused to … because it violates the following Content Security Policy directive".
3. After the deploy, `curl -sI https://kode.eus/` shows the headers production sends.
