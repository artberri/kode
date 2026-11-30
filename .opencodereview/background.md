KODE (domain kode.eus) is a Next.js 16 App Router app in TypeScript 7 with Tailwind, deployed to Cloudflare Workers through OpenNext, so production code runs on `workerd`, not Node. Today it serves a free QR code generator that runs entirely in the browser, with no login or stored data. The MVP in progress adds accounts, bio pages at kode.eus/<name>, short links and dynamic QR codes under /k/ and /q/, and cookie-free stats, all on Cloudflare storage: from then on the app holds personal data and serves content people write, so privacy, abuse and injection defects matter. The site is in Basque; code in English. oxfmt owns formatting and oxlint (type-aware, warnings as errors) plus strict `tsc` own lint and type errors, so leave style and anything those tools catch to them.

Before raising any finding, read these files:

- docs/KNOWN_NON_ISSUES.md: settled conventions. A finding that matches an entry there is not a defect; do not raise it.
- docs/PRE_PR_REVIEW.md: the defect types this repo prioritises. The "Always" list applies to every change.

Check these against the diff: scan their headings and read only the entries for areas the change touches.

- docs/FOOTGUNS.md: runtime pitfalls that pass review and type checks.
- docs/SECURITY_HEADERS.md: the Content Security Policy.
- docs/STATS_PRIVACY.md: what may be recorded about a visit, and what never is.
- docs/URLS.md: URL map, path resolution, usernames and reserved words.
- docs/SCANNER_COMPATIBILITY.md: what real phone scanners do with each kind of code.

Conventions from AGENTS.md that look like defects to an outside reviewer but are deliberate: Node and Bun both pinned (Bun for packages and scripts, Node for the Next.js, OpenNext and Wrangler CLIs); `cacheComponents` off and no incremental cache configured; a committed, generated `cloudflare-env.d.ts`; a Next.js-generated block in AGENTS.md; copy compiled by Paraglide into a gitignored folder, from a hand-written `project.inlang/`.
