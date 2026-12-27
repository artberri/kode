# KODE

KODE (`kode` package, domain `kode.eus`) hosts three products: a QR code generator, a URL shortener and a bio page builder. The **QR code generator** is live: it runs entirely in the browser, with no login, database or stored data, and it stays that way. The **URL shortener** and **bio pages** are being built as the MVP, with accounts, storage on Cloudflare and cookie-free stats: see [MVP plan](#mvp-plan).

The site is in **Basque only** for now: write all user-facing text in Basque, including metadata, error messages and `alt` text. The root layout declares `lang="eu"`.

**Code is in English**, even where it names a Basque concept: file names, identifiers, union and enum values, HTML `id` and `name` attributes, and test fixtures (`LinkForm`, `type: "link"`, `id="step-content"`). Basque goes only where people see it: copy, which lives in `messages/eu.json` (see [Copy](#copy)), download file names and URL fragments such as `#sortzailea`. When a value is both, keep the code value in English and map it to its Basque form in one table, as `TYPE_NAMES` in `download-step.tsx` does for the content types with the `download_name_<type>` messages.

[`docs/GLOSSARY.md`](docs/GLOSSARY.md) holds the domain's terms, each with its code identifier and, for a concept people see, its Basque name: use them exactly as written there.

## Toolchain

- proto pins Node and Bun in `.prototools`. Bun installs packages and runs scripts (`bun add`, `bun run <script>`); Node runs Next.js, OpenNext and Wrangler, which are Node CLIs. Keep `bun.lock` as the only lockfile.
- `bun run qa` (lint, type check, tests) is the gate: a change is done when it passes with zero warnings. Formatting is left to the `pre-commit` hook.
- Format with `bun run format` rather than by hand. Indentation comes from `.editorconfig` (tabs; spaces only for YAML), which oxfmt reads.
- Claude Code's TypeScript language server is the project plugin in `.claude/marketplace/`, which runs TypeScript 7's built-in `tsc --lsp`. TypeScript 7 ships no `tsserver.js`, so `.claude/settings.json` turns off the official `typescript-lsp` plugin (built on `typescript-language-server`) for this project.
- Copy compiles with Paraglide: `bun run paraglide` turns `messages/` into `src/shared/i18n/paraglide/`, which is gitignored, and every script that needs it (`dev`, `build`, `lint`, `typecheck`, `test`, `qa`…) runs it first; `dev` also watches `messages/`. The inlang project in `project.inlang/` is written by hand, so never run `paraglide-js init`, which rewrites it and loads plugins from a CDN.
- D1 queries compile with Reylo the same way: `bun run queries` builds `.reylo/dev.sqlite` from `reylo/migrations/` and turns each slice's `infrastructure/queries/**/*.sql` into its `queries/index.ts`, which is gitignored, and every script that needs it runs it first. A misspelled column fails there, at its line in the `.sql` file ([0028](docs/decisions/0028-reylo-d1.md)).
- Git hooks live in `.githooks/`; `bun install` points `core.hooksPath` at them. `pre-commit` formats staged files, `commit-msg` runs commitlint, so commit messages follow Conventional Commits with body lines of 100 characters or fewer, and `pre-push` refuses a push to `main`.

## Secrets

Never read, print, copy or edit a file that holds secrets: `.env`, `.env.*` and `.dev.vars*`, wherever they are (`infra/.env`), except their `.example` templates. Checking which keys are set counts as reading. The user fills these files in; when a value or a check is needed, ask them. `.claude/hooks/guard-secrets.mts` blocks it for Claude Code.

## Copy

User-facing text lives in `messages/eu.json` and reaches the code as `m.<key>()` from `@/shared/i18n/paraglide/messages`: `bun run typecheck` fails on a missing key or parameter. Lint keeps messages out of `domain/` and `application/`, so only `src/app/`, `src/shared/ui/` and a slice's `infrastructure/ui/` call them. Brand and format names (`KODE`, `PNG`, `WhatsApp`), URLs and URL fragments stay in code.

- **Keys** are `snake_case`, prefixed by where the text appears: `layout_…`, `home_…`, `shared_<component>_…`, `generator_<step>_…`, `form_<type>_…`, `form_common_…`, `download_name_<type>`, `dashboard_…`, `email_…` (the emails an adapter sends).
- **Call a message when rendering**, never when a module loads: a table of copy holds the function (`title: m.home_reason_basque_title`) and the component calls it, and metadata comes from `generateMetadata()`. The text can then follow the request's language later.
- **One complete message per sentence**, with interpolated values as parameters (`{fileName}`), so another language can reorder its words and make them agree.
- **Text with markup** splits into one message per styled run (`home_hero_title_line_1` to `_3`); the JSX keeps the markup.
- **A parameter stands alone:** attach no Basque case ending to it (`{name}k`). Rewrite the sentence, or use a `select` variant.
- **A long document** (the terms, the privacy policy) is one MDX file per language beside its route, imported by its page; its metadata stays in messages ([0027](docs/decisions/0027-long-copy-in-mdx.md)).

## Linting and types

- oxlint runs type-aware rules (`oxlint-tsgolint`) and treats warnings as errors; TypeScript is strict, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Fix the code to satisfy a rule; a disable comment needs a reason next to it.
- `typescript/prefer-readonly-parameter-types` is off: React props and `ReactNode` can't be deeply readonly. `typescript/no-unsafe-class-instance-assignment` is off, and so is `no-unused-private-class-members` in `domain/`: they report the ports that adapters `implements` and the aggregates' nominal member.
- `lint` and `typecheck` run `next typegen` first, so route types such as `LayoutProps` and `PageProps` exist.

## Architecture

Ports and adapters, organised in vertical slices, one per product:

```
src/
├── app/                 # Next.js routes: thin, they wire a slice's use cases to its adapters
├── shared/              # the only code slices share; keep it small, and it imports no slice
│   ├── building-blocks/ # what every slice builds on: `Command`, `Query`, `Repository`, `Clock` (0022)
│   └── <module>/        # flat for pure helpers, or layered like a slice (observability)
└── <slice>/             # qr-code (pending migration to 0020), accounts, short-links, bio-pages
    ├── domain/          # pure: entities, value objects, rules; no framework, no I/O
    ├── application/     # use cases and the ports (abstract classes) they need; imports only domain
    └── infrastructure/  # adapters: UI components (`ui/`), storage, external services; in-memory fakes in `__testing__/`
```

- A shared module can have the same layers as a slice, with the same rules: a slice's `domain/` and `application/` use its `domain/` and `application/` through its `index.ts`, and only `infrastructure/` and tests import its adapters, by path ([0019](docs/decisions/0019-layered-shared-modules.md)).
- Slices stay independent: inside a slice, import with relative paths; across slices, only `@/shared` is allowed. oxlint enforces the layers and the `@/` aliases (`no-restricted-imports` overrides in `.oxlintrc.json`); it can't see a relative path that climbs into another slice, so review catches that.
- A port lives in `application/` and is named for what the use case needs (`QrCodeRenderer`, `ShortLinkRepository`), not for the technology behind it. It is an abstract class with abstract members only, which adapters and fakes `implements`; a repository port extends `Repository<Aggregate>`, and two ports with the same members each get a `declare`d `kind`, so the compiler tells them apart ([0022](docs/decisions/0022-command-query-classes-and-diod.md)). A slice may use a shared module's port instead when the resource behind it is shared by every slice, as `Logger` from `@/shared/observability` is ([0019](docs/decisions/0019-layered-shared-modules.md)).
- **Aggregates** are immutable classes: `create` checks the rules and may raise events, `restore` rebuilds from storage, and every change returns a new instance. Fields are public and `readonly`, the constructor freezes the instance, and a `declare`d private member keeps the type nominal, so tests compare whole instances. Value objects are immutable too ([0020](docs/decisions/0020-immutable-aggregates-and-repositories.md)).
- **Repositories**, one per aggregate: `save` (upsert), `findById`/`getById` and finders named for what they look up. The use case orchestrates; the repository decides nothing. The D1 row is a projection, mapped in `infrastructure/`, and unique constraints guard races.
- **A use case returns its own result type**, never a domain object: routes and UI see only what it chose to expose.
- **Domain events** are plain data in a shared module: the use case saves, then publishes the aggregate's `pendingEvents` through `EventPublisher`, which awaits each handler, a use case in another slice wired in `src/app/` ([0021](docs/decisions/0021-in-process-domain-events.md)).
- **Account data leaves with its owner** (GDPR Art. 15, 17 and 20). A slice that stores something an account owns deletes all of it with the account: the accounts slice's own rows cascade, and every other slice handles `account.deleted` with a command that deletes its D1 rows, KV entries and R2 objects, and adds its part to the jobs Worker's nightly reconciliation, which deletes what a failed handler left. Foreign keys never cross slices ([0031](docs/decisions/0031-data-across-slices.md)). It exports what the person gave or what was observed about them (links, bio pages, sessions) as an export part in `src/app/dashboard/(signed-in)/ezarpenak/esportatu/route.ts`, under a top-level key of its own. Visit stats are anonymous aggregates about visitors, not personal data of the owner, so they stay out of the export.
- **The privacy policy follows the code.** A change that collects new personal data, keeps data longer, sets a cookie, uses browser storage or adds a third party updates `src/app/pribatutasuna/privacy.eu.mdx` in the same pull request, and `src/app/baldintzak/terms.eu.mdx` when it changes what people may do.
- One use case per file, named for it (`export-qr-code.ts`), with its acceptance test in `__tests__/` beside it. Steps several use cases share go to a helper or an application service in `application/`, or to a function in `domain/` when they are pure; never merge two use cases into one file to share them.
- **A use case is a class** from `@/shared/building-blocks`: a command (one that changes something) extends `Command`, names its `event` and implements `handle`, and its `execute` logs one line with the outcome; never override `execute` or call `runCommand` yourself. A query extends `Query` and logs nothing. Its ports go in through its own constructor, one positional parameter per port, none optional; a setting that is no port goes in the input ([0022](docs/decisions/0022-command-query-classes-and-diod.md)). A log line holds only the closed fields of `LogEntry`: never an email address, an IP, a token, a code, a session id or text a person typed ([0017](docs/decisions/0017-logging.md)).
- **Register in the container without a lifetime:** diod then builds a new instance each time something needs one. A class with no binding goes in with `.use(X)` (`register(Clock).use(SystemClock)`), with `.withDependencies([...])` only when its constructor takes ports; one that takes a binding or a secret goes in with `useFactory`. Make something a singleton (`useInstance`, `.asSingleton()`) only when it must be shared, because it holds state or is costly to build, and say why in a comment. A container lasts one request or job run, so a singleton saves little and can carry state from one use to the next.

## Testing

Outside-in TDD with Vitest (`bun run test`, `bun run test:watch`):

Every test lives in a `__tests__/` folder inside the folder it tests (`application/__tests__/request-sign-up.acceptance.test.ts` tests `application/request-sign-up.ts`), and its file suffix names its kind. Fakes, fixtures and test helpers live in `__testing__/`, inside the `infrastructure/` of the slice or shared module that owns the port, or beside the module they help test (`@/shared/db/__testing__`). Only tests and other `__testing__/` code import from `__testing__/`, which oxlint enforces, so none of it ships ([0023](docs/decisions/0023-test-folders.md)).

1. **Acceptance test per use case**, first: `<use-case>.acceptance.test.ts`. It drives the use case through its input and replaces expensive or unrunnable adapters (database, network) with hand-written in-memory fakes from the slice's `infrastructure/__testing__/`. Prefer a fake to a mock.
2. **Unit tests** where an inner piece deserves its own: `<name>.test.ts`, for pure code only, with no I/O or infrastructure; `vi.fn()` only when a collaborator can't be faked.
3. **Integration tests** for code against real infrastructure run locally, such as a local D1 or the file system: `<name>.integration.test.ts`. `startLocalD1()` from `@/shared/db/__testing__` gives a suite its own in-memory D1 with the migrations applied.
4. **Contract tests** when a port gets a real adapter: one suite, `<name>.contract.test.ts`, run against both the fake and the real adapter, so the fake can't drift. Its real half is an integration test.
5. **Component tests** for UI with real logic: `<component>.test.tsx`, with Testing Library in `happy-dom` (`vitest.setup.dom.ts` adds the jest-dom matchers). Query by role and label, as a user would.

Vitest runs `.test.ts` files in Node and `.test.tsx` files in `happy-dom` (`vitest.config.mts`). Test files may import `infrastructure/` and `__testing__/` to wire fakes; the layer rules don't apply to them, but the slice rule does.

## Cloudflare

The app deploys to Cloudflare Workers through OpenNext (`@opennextjs/cloudflare`), so production runs on `workerd`, not Node.

- `bun run dev` is the fast loop; `bun run preview` builds and serves the real Worker locally. Verify on `preview` anything touching caching, middleware, headers or bindings.
- Leave `cacheComponents` off in `next.config.ts`: see [FOOTGUNS.md](docs/FOOTGUNS.md).
- Read bindings through `getCloudflareContext()`. After editing `wrangler.jsonc`, run `bun run cf-typegen` to refresh `cloudflare-env.d.ts`, with no `.open-next/` on disk: see [FOOTGUNS.md](docs/FOOTGUNS.md).
- No incremental cache is configured (`open-next.config.ts`). Add the R2 cache when a page needs ISR or revalidation.
- `next.config.ts` sends a Content Security Policy that allows only what the pages load today. Read [SECURITY_HEADERS.md](docs/SECURITY_HEADERS.md) and update the policy in the same change whenever a page loads something new (script, style, font, image, connection, another origin) or serves user content.
- **Third parties:** self-host everything. Pages load only from their own origin, and the build downloads nothing from a CDN: packages come from npm through `bun.lock`, and fonts and assets are committed. An exception needs an accepted record in [`docs/decisions/`](docs/decisions/README.md) ([0001](docs/decisions/0001-self-host-everything.md)).
- `main` is always live: every merge into it deploys to production once QA passes. Infrastructure is code in two places ([0012](docs/decisions/0012-opentofu-infrastructure.md)): `infra/` (OpenTofu) holds D1, KV, R2, the Email Sending domain, the Turnstile widget and the zone setup (`www` record and redirect, the apex's SPF, Zoho Mail's MX and DKIM, the ownership verification records, HTTPS, TLS, HSTS), and only CI applies it; `wrangler.jsonc` holds the Worker, its routes, Custom Domains and bindings. The dashboard-side setup (token, secrets, state bucket, the rules on `main`) is in [DEPLOYMENT.md](docs/DEPLOYMENT.md): read it before touching the domain, the deploy job or the zone.
- **Pull requests:** changes reach `main` only through a pull request, squash-merged, so its title is a Conventional Commits subject ([0010](docs/decisions/0010-deploy-through-pull-requests.md)). Agents push branches and open pull requests; the user merges, and an agent turns on auto-merge (`gh pr merge --auto --squash`) only when the user asks for it. A push to `main`, `--admin` and a merge by hand are the user's alone, and `.claude/hooks/guard-main.mts` blocks them for Claude Code. To ship a change, use the `deliver` skill: it opens the pull request, reviews it and watches its checks.

## Design

The design lives in two Claude Design artifacts. Read an artifact's files with the Artifact tool (`action: "read"`, by file `path`), never by fetching the URL.

- **Design system** (<https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>): the tokens, the brand book, and every UI component with its variants, built from this repo ([0032](docs/decisions/0032-design-system-from-code.md)): its bundle from `src/shared/ui`, its hand-written files from `design-system/`. It is the source of truth for how the UI looks. Before building or changing UI, read `design-system/README.md` and the `design-system/components/<Component>/README.md` of each component you touch. Shared components live in `src/shared/ui/` under the same names, and the tokens in the `@theme` of `src/app/globals.css`. Build a component only when a feature needs it.
- **Keep the two in step:** a pull request that adds or changes a token or a shared component changes `design-system/` with it: `tokens.json` (a test compares it with `@theme`), the component's `README.md` and `preview.html`, and `design-system/entry.ts` for a new component (the build test renders each preview). After it merges, publish with the `sync-design-system` skill: the artifact's page is read-only, so that is the only way it changes.
- **Page designs** (<https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>): a canvas of artboards. `AltLauburuGoxoa.dc.html` ("✓ A2") is the approved home page; the other artboards are discarded explorations.

## Assets

[`ASSETS.md`](ASSETS.md) gives every font, image and drawing a row with its source and license: add the row in the same change that adds or replaces an asset, and read its font rules before touching a font. Fonts are self-hosted OFL files, committed and loaded with `next/font/local`.

## MVP plan

The MVP adds short links, dynamic QR codes, bio pages and cookie-free stats: [`docs/ROADMAP.md`](docs/ROADMAP.md) has the phases. Before working on links, bio pages or stats, read [`docs/MVP.md`](docs/MVP.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/URLS.md`](docs/URLS.md), and [`docs/STATS_PRIVACY.md`](docs/STATS_PRIVACY.md) before recording anything about a visit. Every architectural decision gets a record in [`docs/decisions/`](docs/decisions/README.md), including the open decisions listed in `ARCHITECTURE.md`.

## Review docs

- [`docs/decisions/`](docs/decisions/README.md): accepted decision records. Read the ones covering an area before changing it, and write one when a change needs an exception.
- [`docs/KNOWN_NON_ISSUES.md`](docs/KNOWN_NON_ISSUES.md): deliberate patterns that look like defects. Read it before acting on a review comment, and before writing code in an area it covers.
- [`docs/PRE_PR_REVIEW.md`](docs/PRE_PR_REVIEW.md): check your diff against it before opening a pull request.
- [`docs/FOOTGUNS.md`](docs/FOOTGUNS.md): runtime traps that pass review and type checks. Scan its headings when a change touches the same areas.
- [`docs/SCANNER_COMPATIBILITY.md`](docs/SCANNER_COMPATIBILITY.md): what real phone scanners do with each kind of code. Read it before changing an encoder or adding a content type, and add what a real-phone check finds; `scanner-compatibility.test.ts` guards the known traps.
- [`docs/FOLLOW_UPS.md`](docs/FOLLOW_UPS.md): work deferred until a backend exists and not in the MVP. Add to it rather than building what it lists, and check it when planning work on the URL shortener or bio pages.

## Software factory

Plans and boards marked `**Autopilot:** on` run unattended in GitHub Actions, one phase per run ([0014](docs/decisions/0014-unattended-plan-execution.md)); on a board without a marker, only its plans that carry their own do ([0029](docs/decisions/0029-autopilot-per-plan.md)). `create-plan` writes them on request, and the Unattended runs sections of `execute-plan` and `deliver` say how a run behaves.

- Every pull request a run opens is labelled `factory`. A draft labelled `needs-input` waits for the user: numbered questions or what to check, in its body.
- A comment mentioning `@claude` on a factory pull request resumes the run on its branch; only users with write access can start one.
- The user merges every factory pull request, and a merge starts the next ready phase. Runs never merge or turn on auto-merge.
- A `gate` job judges each pull request a run leaves open and reports it as one comment and one label, `gate:would-merge` or `gate:needs-owner` ([0036](docs/decisions/0036-risk-gated-factory-merges.md)). It only reports, in shadow mode; a plan opts in with `**Automerge:** low-risk`, its rules live in `scripts/factory/merge-gate.mts`, and a Claude judge with no tools rates what the rules let through.
- Each run's transcripts are kept as an artifact encrypted to the owner ([0034](docs/decisions/0034-encrypted-factory-transcripts.md)). To read a run or learn from runs with `retro` or `capture-learnings`, follow [Reading a run's transcripts](docs/DEPLOYMENT.md#reading-a-runs-transcripts).

## Worktrees

Run `scripts/worktree-setup.sh` inside a new worktree, and again after a branch changes a lockfile. It copies the files `.worktreeinclude` lists from the main checkout and installs what CI installs.

| Server                     | Start                  | Port | Move it with                                      | Also listens on                                                                  |
| -------------------------- | ---------------------- | ---- | ------------------------------------------------- | -------------------------------------------------------------------------------- |
| Next.js dev                | `bun run dev`          | 3000 | `PORT=<port> bun run dev`                         | -                                                                                |
| Worker preview (Wrangler)  | `bun run preview`      | 8787 | `bun run preview -- --port <port>` _(unverified)_ | inspector 9229 (`bun run preview -- --inspector-port <port>`, _unverified_)      |
| Jobs Worker (Wrangler)     | `bun run dev:jobs`     | 8787 | `bun run dev:jobs -- --port <port>`               | inspector 9229 (`bun run dev:jobs -- --inspector-port <port>`, _unverified_)     |
| Redirect Worker (Wrangler) | `bun run dev:redirect` | 8787 | `bun run dev:redirect -- --port <port>`           | inspector 9229 (`bun run dev:redirect -- --inspector-port <port>`, _unverified_) |

The servers move to a free port on their own when the default is taken. [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) says how to check a flow by hand on them: the sign-in codes, the local D1 and KV, data the UI can't make yet, and an empty database. `bun run dev:jobs` runs the jobs Worker on the same local D1 as `bun run dev`; `curl "http://localhost:<port>/__scheduled?cron=0+3+*+*+*"` fires its daily cron ([0024](docs/decisions/0024-jobs-worker.md)). `bun run dev:redirect` serves the redirect Worker on the same local KV, at `http://localhost:<port>/k/<code>` ([0006](docs/decisions/0006-redirect-worker.md)).

The dashboard is served on its own host (`app.kode.eus`, [0008](docs/decisions/0008-app-subdomain-same-app.md)): under `bun run dev` open it at `http://app.localhost:<port>/`, and the site stays on `localhost`. `bun run check:hosts` builds the Worker and checks both hosts on its preview, as CI does; to request the app host on a preview by hand, start it with `--infer-origin-from-routes=false`, or Wrangler answers every host as `kode.eus`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
