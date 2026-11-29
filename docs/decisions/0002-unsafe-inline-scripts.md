# 0002: Allow inline scripts in the Content Security Policy

**Status:** Accepted

## Context

Next.js hydrates its pages with inline scripts. A strict Content Security Policy allows inline scripts only with a per-request nonce. Next.js can add one, through a `proxy.ts`, but only to dynamically rendered pages: every page would then render on each request, losing the prerendered HTML and spending Worker CPU on every visit (the free plan allows 10 ms per request).

That cost buys little while the site serves no user content: there is no stored data, no login, and the only HTML injected (`qr-preview.tsx`) is an SVG the app generates itself.

## Decision

`script-src` allows `'self' 'unsafe-inline'`, with no nonce. `'unsafe-eval'` is added under `next dev` only, for React's debugging, and never in production. Every other directive stays locked to the site's own origin, framing, plugins and `<base>` hijacking stay blocked, and [0001](0001-self-host-everything.md) still applies: `'unsafe-inline'` allows no other origin.

## Consequences

- Pages stay prerendered and cost no Worker CPU to serve.
- An injected inline script would run. The risk stays low only while no page shows content a visitor wrote or uploaded.
- **This stops holding when a page serves user content**, such as the planned bio pages (text, links, avatars) or short-link previews. Before such a page ships, it moves to a nonce-based CSP (`script-src 'self' 'nonce-…' 'strict-dynamic'`) with its own `headers()` entry, and a new record supersedes this one for those pages.
