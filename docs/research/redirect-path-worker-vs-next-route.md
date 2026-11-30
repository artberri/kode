# Research: Redirect path, a dedicated Worker or a Next.js route

**Date:** 2026-11-30
**Status:** Feasible with caveats (recommend a dedicated Worker; verify route precedence on the real zone first)

## Summary

Issue #2 asks how `kode.eus/k/<code>` and `kode.eus/q/<code>` should be served: by a small Worker of their own, or inside the existing OpenNext Worker. Cloudflare documents that a Worker route takes precedence over a Custom Domain on the same hostname, so a second Worker on `kode.eus/k/*` and `kode.eus/q/*` can sit in front of the Next.js app without moving it. A dedicated Worker meets the MVP's targets (p95 under 50 ms, working when the app is down) with far less risk than a Next.js route, at the cost of a second Worker to build, deploy and test. Recommendation: a dedicated redirect Worker, with a quick check of route precedence on `kode.eus` before the first deploy.

## Current state

- One Worker, `kode`, built by OpenNext 1.20.17 from Next.js 16.4.6 and deployed by Wrangler 4.163.0 (`wrangler.jsonc`), on `kode.eus` as a Custom Domain. Its only binding is `ASSETS`.
- CI (`.github/workflows/ci.yml`) runs QA, then `bun run deploy` (`opennextjs-cloudflare build && deploy`) on every push to `main`.
- The built server bundle is about 22 MB on disk (`.open-next/server-functions`), before compression.
- The MVP asks for redirects under 50 ms at p95 that keep working if the app is down ([MVP.md](../MVP.md)); [ARCHITECTURE.md](../ARCHITECTURE.md) proposes a dedicated Worker reading KV and writing one stats event, and lists this choice as open decision 1.
- No short links exist yet, so nothing in production depends on `/k/` or `/q/`.

## Findings

### Can a second Worker own `/k/*` and `/q/*` on a Custom Domain?

Yes, on paper. Cloudflare's routing docs say routes "take precedence if configured on the same hostname" as a Custom Domain, and that a Worker on a Custom Domain is treated as an origin that Workers on routes can `fetch()`. A route pattern is the only way to split paths on one hostname, since a Custom Domain takes every path. Among routes, the most specific pattern wins. No source tests this exact pair (a path route plus a Custom Domain Worker on the apex), so it needs one request against the real zone before relying on it.

### Option A: a dedicated redirect Worker

- **Speed:** a few hundred lines with no framework: parse the path, lowercase the code, one KV read, a 302, one Analytics Engine data point through `ctx.waitUntil`. CPU per request should stay well under 1 ms; KV reads and network waits don't count towards the CPU limit (10 ms on the free plan).
- **Availability:** its own deploy and its own isolate. A broken Next.js build, a Next.js init error or an overloaded app Worker don't touch it.
- **Cost:** a second `wrangler` config, a second deploy step in CI, its own `cf-typegen` output, and the KV namespace and Analytics Engine dataset declared in both configs. Requests count towards the same account-wide daily quota either way.
- **Code:** the lookup and normalisation rules belong in the `short-links` slice (domain and a use case); the Worker is a thin adapter around them, bundled by Wrangler's esbuild, so the slice stays the single source of the rules.

### Option B: a Next.js route handler in the OpenNext Worker

- **Speed:** every request goes through the OpenNext runtime and Next.js routing. Reports put light server-rendered pages at about 9 ms of CPU and show cold-isolate spikes from 20 ms to 300 ms of CPU (opennextjs-cloudflare #653). That is close to or over the free plan's 10 ms per request, and far from a predictable p95 under 50 ms.
- **Availability:** redirects share the app's fate: a bad deploy, an init error masked as `Cannot read properties of undefined` (#1235) or an isolate degraded by heavy SSR renders until it fails with `exceededCpu` (#1381) would take redirects down with the site. #1381 reports route handlers stayed healthy while pages failed, but on the same isolate the risk is shared.
- **Cost:** none up front: one Worker, one deploy, one config.

### Option C: a custom entry point that answers `/k/` and `/q/` before Next.js

OpenNext documents wrapping its generated handler in a custom Worker (`howtos/custom-worker`): your `worker.ts` imports `.open-next/worker.js` and becomes `main`. Its `fetch` could answer `/k/` and `/q/` itself and pass everything else to Next.js, as one #1381 reporter does with a Cache API layer. Redirects then skip Next.js rendering, but still load the whole OpenNext bundle on a cold isolate and still share its deploy, so it fixes speed on warm isolates but not availability.

## Known issues and risks

| Risk                                                                                    | Severity | Mitigation                                                                                                                                                    |
| --------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A path route might not win over the Custom Domain on the apex                           | High     | Before launch, deploy the redirect Worker answering 404 for every code and check `kode.eus/k/x` reaches it and `kode.eus/` still reaches the app              |
| KV is eventually consistent (changes can take up to about 60 s to reach every location) | Medium   | Accept it for edits; state it in the dashboard copy; for abuse takedowns, check a short-lived "blocked" list or accept the delay and say so in the admin view |
| Two Workers drift (bindings, compatibility dates, deploy order)                         | Medium   | One CI job deploys both from the same commit; shared bindings declared once per config with the same IDs; a check that both configs agree                     |
| Local development needs both Workers                                                    | Low      | `wrangler dev` with both configs, or run the redirect Worker alone; acceptance tests drive the use case with in-memory fakes, so most tests need neither      |
| The paused or blocked page needs Basque copy and the site's look                        | Low      | The redirect Worker answers with a 302 to a site page on `kode.eus` (rendered by Next.js) instead of rendering HTML itself                                    |

## Integration path (high level)

1. Settle the choice in a decision record (0006).
2. In the `short-links` slice: the code rules (alphabet, length, lowercasing) and a "resolve short link" use case with a `LinkLookup` port and an in-memory fake, with its acceptance test.
3. A `workers/redirect/` Worker: its own `wrangler.jsonc` with routes `kode.eus/k/*` and `kode.eus/q/*`, the KV binding and the Analytics Engine dataset, wrapping the use case.
4. CI deploys both Workers on push to `main`, and QA type-checks and tests both.
5. Verify route precedence on the real zone with a redirect Worker that answers 404 for every code, before any link exists.

## Open questions

- Does a path route beat the Custom Domain on the apex in practice? Needs one deploy to check.
- Should a paused or blocked link redirect to a site page or return a page of its own? A site page keeps copy and design in one place.
- How quickly must an abuse takedown take effect: is KV's propagation delay acceptable for the admin view's "disabled at once"?
- Is a benchmark still worth running? Issue #2 asked for one; the sources above make the gap clear enough that a benchmark would only confirm it, but it is cheap once the Worker exists.

## Sources

- Cloudflare: [Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [Limits](https://developers.cloudflare.com/workers/platform/limits/)
- OpenNext: [Custom worker](https://opennext.js.org/cloudflare/howtos/custom-worker), [Performance](https://opennext.js.org/cloudflare/perf)
- opennextjs-cloudflare issues: #653 (performance and cold-isolate CPU), #1381 (SSR renders degrade an isolate until `exceededCpu`; route handlers unaffected), #1235 (init errors masked), #1287 (intermittent "Worker hung")
- KODE: `wrangler.jsonc`, `.github/workflows/ci.yml`, `package.json`, [MVP.md](../MVP.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [URLS.md](../URLS.md)
