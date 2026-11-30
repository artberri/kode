# 0006: Serve short links from a dedicated Worker

**Status:** Accepted

## Context

Short links (`kode.eus/k/<code>`) and dynamic QR codes (`kode.eus/q/<code>`) must answer in under 50 ms at p95 and keep working when the app is down ([MVP.md](../MVP.md)). The site is a Next.js app served by one OpenNext Worker on `kode.eus` as a Custom Domain. Requests through OpenNext cost several milliseconds of CPU, with cold-isolate spikes far above the free plan's 10 ms limit, and share the app's deploys and failures. Cloudflare lets a Worker route take precedence over a Custom Domain on the same hostname. The research is in [redirect-path-worker-vs-next-route.md](../research/redirect-path-worker-vs-next-route.md).

## Decision

- A dedicated redirect Worker serves `kode.eus/k/*` and `kode.eus/q/*` through Worker routes, in front of the app's Custom Domain.
- It lowercases the code, reads the link from KV, answers with a 302, and writes one stats event with `ctx.waitUntil`, nothing else. A paused, blocked or unknown link gets a 302 to a site page that explains it, or a 404.
- The rules (code alphabet and length, lowercasing, what each link status does) live in the `short-links` slice; the Worker is an adapter around its use case.
- Both Workers deploy from the same commit in CI.

## Alternatives considered

- **A Next.js route handler in the OpenNext Worker.** One Worker and one deploy, but every redirect pays for the OpenNext runtime and Next.js routing, and fails whenever the app fails.
- **A custom entry point that answers before Next.js.** Fast on a warm isolate, but it still loads the whole OpenNext bundle on a cold one and still shares the app's deploys.

## Consequences

- Redirects stay fast and keep working through an app outage or a bad app deploy.
- The repository gains a second Worker: its own config, type generation, deploy step and local development command.
- KV is eventually consistent, so an edited or disabled link can keep its old destination for up to about a minute in some locations.
- This holds only if a path route wins over the Custom Domain on `kode.eus`. Check that with a Worker that answers 404 for every code before any link exists; if it doesn't, revisit this record.
