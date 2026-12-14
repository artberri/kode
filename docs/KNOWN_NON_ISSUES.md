# Known non-issues

Reviewers, human and automated, keep flagging some patterns in this repo that are deliberate. Each entry here records one of them and why it is fine, so the next review doesn't raise it and nobody "fixes" it.

Read this file in two situations:

1. **Before acting on a review comment** that matches an entry: the answer is a reply on the thread, not a commit.
2. **Before writing code** in one of these areas, so you match the convention the first time.

Add an entry when a finding is rejected with a reason that will hold next time. If you disagree with an entry, change the convention deliberately and update the entry; don't fork it in one file.

## Toolchain

**Both Node and Bun are pinned in `.prototools`.** Bun installs packages and runs scripts; Node runs Next.js, OpenNext and Wrangler, which are Node CLIs. Dropping Node would leave those tools on whatever Node the machine has, or on Bun's runtime, which they don't support. Settled in `AGENTS.md`.

**The `prepare` script ends with `|| true`.** It points `core.hooksPath` at `.githooks` on `bun install`, and skips that where there is no git repository, such as a CI build from a tarball, instead of failing the install. Settled in commit `7172108`.

## Linting and types

**`typescript/prefer-readonly-parameter-types` is off in `.oxlintrc.json`.** React props and `ReactNode` can't be deeply readonly, so the rule fires on every component. Keep it off rather than adding disable comments.

## Architecture and tests

**Acceptance tests use in-memory fakes, not the real adapters.** Outside-in TDD: each use case is tested through its input with hand-written fakes for databases and other expensive or unrunnable adapters. Shared contract tests keep the fakes honest once a real adapter exists. Settled in `AGENTS.md`, Testing.

**Test files in `application/` import from `infrastructure/`.** A test is where a use case gets wired to its fakes, so the layer rules in `.oxlintrc.json` are lifted for `*.test.ts` and `*.test.tsx`; the slice rule still applies.

## Cloudflare and Next.js

**`cloudflare-env.d.ts` is a committed generated file.** Cloudflare recommends committing it so type checks work straight after a clone. Regenerate it with `bun run cf-typegen` after editing `wrangler.jsonc`; never edit it by hand. Settled in commit `0a09ccd`.

**`open-next.config.ts` configures no incremental cache.** Every page is static for now, so there is nothing to cache or revalidate. Add the R2 cache with the first page that needs ISR or revalidation.

**The OpenNext build warns `Duplicate key "frame" in object literal`.** `src/app/hero.tsx` overrides one field with `{ ...defaultDesign(""), frame: "none" }`; the bundler inlines the function's object, sees `frame` twice, and warns. The later value wins, as intended.

**The Content Security Policy allows `'unsafe-inline'` scripts.** Next.js hydrates with inline scripts, and a nonce would make every page render on each request, losing the prerendered HTML for little gain while no page shows user content. Everything else is locked to the site's own origin. This holds only until a page serves user content: then that page moves to a nonce. Settled in [decision 0002](./decisions/0002-unsafe-inline-scripts.md).

**`next.config.ts` calls `void initOpenNextCloudflareForDev()`.** OpenNext requires this call so `getCloudflareContext()` returns bindings under `next dev`; the `void` intentionally discards its promise, as nothing waits on it.

## Design system

**The design-system artifact's page is read-only.** Its index sets `"editing": "code"`, so nobody can edit it on claude.ai: it is built from `src/shared/ui` and `design-system/`, and the `sync-design-system` skill publishes it after a merge. Change the code and `design-system/` instead. Settled in [decision 0032](./decisions/0032-design-system-from-code.md).

**The QrSticker and TicketCard previews load `qrcode-generator` from jsDelivr.** Self-hosting ([decision 0001](./decisions/0001-self-host-everything.md)) covers the website, whose pages load only from their own origin; the design-system artifact is a design tool, not a page of the site, and its previews need a QR encoder the bundle doesn't ship. The build suite stands in for it. The user's call, 2026-12-14.

## Agent docs

**`AGENTS.md` contains a Next.js-generated block between `nextjs-agent-rules` markers.** `next dev` adds it back whenever it is missing, so it is committed on purpose; removing it only produces an uncommitted change on the next run.
