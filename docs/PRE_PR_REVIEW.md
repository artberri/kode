# Pre-PR review

Check your own diff against this list before opening a pull request. Every item is a mistake review has caught in this repo more than once: catching it here costs a minute, in review a round trip, in production an incident.

It doesn't replace the formatters, linters, type checks and tests. Run `bun run qa` first; this is the correctness pass on top.

**How to use it:** read your diff, then work through "Always" plus the sections matching what you touched. When a check turns up something deliberate, it probably belongs in [KNOWN_NON_ISSUES.md](./KNOWN_NON_ISSUES.md).

## Always

- **The diff contains only this change.** No drive-by reformatting, unrelated files or reordered imports in files you didn't otherwise edit.
- **Every consumer of what you changed is updated in the same PR.** Interfaces, config keys, exports, payloads, and the ones the compiler won't catch: test mocks, fixtures and fakes.
- **Docs that describe what you changed are updated in the same PR.** After a rename, search the Markdown files too.
- **The privacy policy still tells the truth.** New personal data, a longer retention, a cookie, browser storage or a new third party is described in `src/app/pribatutasuna/privacy.eu.mdx`, and a change to what people may do in `src/app/baldintzak/terms.eu.mdx`, in the same PR.
- **Everything is still self-hosted.** No new origin, CDN, or download at build time (a plugin URL, a remote script or font) without an accepted record in [decisions/](./decisions/README.md).

## When the diff adds or changes a use case

- **The use case has an acceptance test that drives it through its input.** Expensive or unrunnable adapters are replaced by in-memory fakes from the slice's `infrastructure/__testing__/`, not by mocks of the use case's own collaborators.
- **No relative import climbs into another slice.** oxlint only catches `@/` aliases; a path like `../../short-links/...` from inside a slice gets past it. Cross-slice code goes through `@/shared`.
- **Tests sit in `__tests__/`, and fakes and test helpers in `__testing__/`** ([0023](decisions/0023-test-folders.md)), never beside production files.
- **A new port is named for what the use case needs, and has a fake.** A port named after a technology (`D1LinkStore`) belongs in `infrastructure/` as an adapter, not in `application/`.

## When the diff changes how the UI looks

- **Someone has seen it rendered, at a phone and a desktop width, before it was committed.** A wrap onto a second line or an icon that suggests the wrong action passes every test. Ask the user whether they want screenshots (the `run-app` skill, on `bun run dev`) or will check it by hand, and wait for their OK, before publishing the change to the design-system artifact too.

## When the diff touches Cloudflare, caching, middleware, headers or bindings

- **The change was verified with `bun run preview`, not only `bun run dev`.** `next dev` runs on Node; production runs on `workerd`, and some failures only show there (see [FOOTGUNS.md](./FOOTGUNS.md)).
- **The Content Security Policy still matches what the pages load.** A page that loads something new (a script, style, font, image or connection, or anything from another origin), or that shows user content, updates the policy in `next.config.ts` and [SECURITY_HEADERS.md](./SECURITY_HEADERS.md) in the same PR, and was checked on `bun run preview` with the console open for "Refused to …" errors. User content also means moving those pages to a nonce.
- **A change to `wrangler.jsonc` comes with a regenerated `cloudflare-env.d.ts`.** Run `bun run cf-typegen` and commit the result, or the binding types drift from the config.

## When the diff changes the database schema

- **The migration works with the code already running.** The deploy job migrates before the new Worker is live, so a migration only adds: a table, a nullable or defaulted column, an index. A rename or a drop takes two pull requests, the first stopping the code using the old name ([decision 0011](decisions/0011-drizzle-d1.md)).
- **No migration already on `main` was edited.** An applied migration is never changed: Drizzle won't rerun it, so the edit reaches no database that already has it. Change the schema and generate a new one with `bun run db:generate`.
- **The migration was generated, not written by hand,** and committed together with its `migrations/meta/` snapshot and journal entry.

## When the diff touches `.github/workflows/`

- **Every action is pinned to a full commit SHA, with its version in a comment** (`uses: owner/action@<sha> # v1.2.3`), so a moved tag can't change what runs with the deploy secrets.
