# 0008: Serve `app.kode.eus` from the same Next.js app, routed by host

**Status:** Accepted

## Context

[0004](0004-dashboard-on-subdomain.md) puts the dashboard, sign-in and API on `app.kode.eus` and leaves open whether that host is the same Next.js deployment as `kode.eus` or a separate one. Today one Next.js app is built by OpenNext into one Worker on `kode.eus`, 0.97 MiB gzipped. A Worker can take several Custom Domains, and Next.js rewrites, redirects and headers can match on the host, which OpenNext's routing supports; `proxy.ts` would also work but is experimental on OpenNext and has had recent regressions. 0004's protection comes from the two origins and the host-only cookie, not from separate Workers. The research is in [app-subdomain-same-app-or-separate.md](../research/app-subdomain-same-app-or-separate.md).

## Decision

- One Next.js app and one Worker serve `kode.eus` and `app.kode.eus`, each a Custom Domain in `wrangler.jsonc`.
- Dashboard routes live under the internal segment `src/app/dashboard/`. A `beforeFiles` rewrite matched on the `app.kode.eus` host sends every path there; a redirect matched on `kode.eus` sends `/dashboard/…` to `app.kode.eus`; `dashboard` is a reserved word.
- Host routing uses `rewrites`, `redirects` and `headers` in `next.config.ts`, not `proxy.ts`. The hostname comes from one constant, `app.localhost` in development.
- Headers differ per host: the dashboard gets its own Content Security Policy and `Cache-Control: private, no-store`.
- Every state-changing request on `app.kode.eus` checks that its `Origin` is `app.kode.eus`, since `kode.eus` is the same site and `SameSite=Lax` doesn't stop it.

## Alternatives considered

- **A separate Next.js app for the dashboard.** Independent deploys, failures and bundles, but the repository splits into two apps with duplicated Next.js, OpenNext, Paraglide, styling, lint and test setups, two dev servers, and slices moved into shared packages.
- **One codebase built twice, one build per host.** Next.js has no supported way to leave routes out of a build.
- **`proxy.ts` routing by host.** Flexible, but OpenNext's Node.js proxy is experimental, and it adds a bundle and a code path that has answered 500 to requests carrying cookies.

## Consequences

- One build, one deploy, one dev server; the slices and their lint rules stay as they are.
- A bad deploy or an overloaded isolate affects both hosts at once; redirects stay apart ([0006](0006-redirect-worker.md)). If dashboard renders degrade bio pages, a separate deployment becomes worth its cost: revisit this record then.
- Any per-isolate global that remembers a host would leak one host into the other. A test on `bun run preview` requests both hosts, in both orders, and checks redirects, links and metadata.
- This holds only if host rewrites work on `workerd` as in `next dev`: check that with a placeholder dashboard page (#9) before building on it.
