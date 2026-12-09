# Footguns

Non-obvious pitfalls in this codebase: code that passes review and type checks but misbehaves at runtime. Each entry shows the wrong way, what happened, and the right way.

Add an entry when you lose real time to a subtle bug the next person would also hit. Keep each heading a short description of the trap, so a reviewer can scan the headings and read only the entries that match what a change touches.

## `cacheComponents` builds fine but hangs every request on Cloudflare

`create-next-app` turns on `cacheComponents` by default. With `@opennextjs/cloudflare` 1.20, `next build` and `opennextjs-cloudflare build` both succeed, and `next dev` works, but the Worker can't serve a page.

**Wrong**

```ts
const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
};
```

On `bun run preview`, the first request hung until `workerd` cancelled it, and every later one returned 500 with "This promise was created by a request that has since ended". Changing the compatibility date or the incremental cache override did not help.

**Right**

```ts
const nextConfig: NextConfig = {
	// cacheComponents stays off until OpenNext supports it on workerd.
};
```

Before turning it on after an OpenNext upgrade, run `bun run preview` and request a page.

## `cf-typegen` after a build breaks CI's type check

`wrangler types` looks for the Worker's entry point, `.open-next/worker.js`, and types it when a build left it on disk.

**Wrong**

```sh
bun run preview      # leaves .open-next/ behind
bun run cf-typegen
```

`cloudflare-env.d.ts` gained a reference to the build output:

```ts
interface GlobalProps {
	mainModule: typeof import("./.open-next/worker");
}
```

`.open-next/` is git-ignored, so the type check passes locally and fails in CI, where nothing has been built.

**Right**

```sh
rm -rf .open-next && bun run cf-typegen
```

Then check that the diff of `cloudflare-env.d.ts` doesn't mention `.open-next`.

## A catch-all `beforeFiles` rewrite swallows `public/` files under `next dev` only

Serving Basque at `/` from a `[locale]` segment means rewriting every unprefixed path to `/eu/…`.

**Wrong**

```ts
rewrites() {
	return Promise.resolve({
		beforeFiles: [{ source: "/:path((?!es|en|eu|_next/).*)", destination: "/eu/:path" }],
		afterFiles: [],
		fallback: [],
	});
},
```

`beforeFiles` runs before Next checks `public/`, so under `next dev` `/manifest.webmanifest` was rewritten to `/eu/manifest.webmanifest` and returned 404. `bun run preview` hid it: there Cloudflare serves static assets before the Worker runs.

**Right**

```ts
rewrites() {
	return Promise.resolve({
		beforeFiles: [],
		afterFiles: [{ source: "/:path((?!es|en|eu|_next/).*)", destination: "/eu/:path" }],
		fallback: [],
	});
},
```

Check a `public/` file on `bun run dev` as well as on `preview`.

## The Worker preview answers every host as `kode.eus`

`opennextjs-cloudflare preview` runs `wrangler dev`, which by default rewrites each request's URL and `Host` header to the first route in `wrangler.jsonc`. A request for `app.kode.eus` reaches Next.js as `kode.eus`, so every host-matched rewrite, redirect and header ([0008](decisions/0008-app-subdomain-same-app.md)) behaves as on the site, and the app host can't be tested.

**Wrong**

```sh
bun run preview
curl --resolve app.kode.eus:8787:127.0.0.1 http://app.kode.eus:8787/   # the site's home page
```

**Right**

```sh
bun run preview -- --infer-origin-from-routes=false
curl --resolve app.kode.eus:8787:127.0.0.1 http://app.kode.eus:8787/   # the dashboard
```

`bun run check:hosts` starts its preview with the flag. Production is unaffected: there each Custom Domain receives its own host.

## A Server Action's `redirect()` on the app host can render the site's page

When a form posts to a Server Action with JavaScript, `redirect()` in the action doesn't send a 303: Next.js fetches the next page itself, on the server, from the request's `initURL` origin, and streams it back in the action's answer. Under `next dev` that origin is `localhost`, not the app host, so the host-matched rewrite ([0008](decisions/0008-app-subdomain-same-app.md)) doesn't apply: after signing in, `app.localhost/` showed the site's home page until a reload, and a request for a code logged a `404` for `/hasi-saioa/kodea` before its `200`. A full URL to the same origin changes nothing, as Next.js still treats it as its own. Production wasn't checked.

**Wrong**

```ts
// In a Server Action on the app host
redirect(DASHBOARD_PAGE);
```

**Right**

```ts
// The action: redirect() only for a post without JavaScript (no `Next-Action` header)
return await follow(result); // src/app/dashboard/sign-in-actions.ts
// The form: a full page load to the page the action names
useFullPageRedirect(state); // src/accounts/infrastructure/ui/use-full-page-redirect.ts
```

A Route Handler, such as `/amaitu-saioa`, answers with its own 303, so the browser loads the next page in full and the rewrite applies.

## A D1 that Drizzle migrated needs the handover before Wrangler applies anything

Wrangler records what it applied in its own table, `d1_migrations`, and never read Drizzle's `__drizzle_migrations` ([decision 0028](decisions/0028-reylo-d1.md)). A local D1 made before the move to Reylo has every table and no `d1_migrations`.

**Wrong**

```sh
bunx wrangler d1 migrations apply DB --local     # or --remote
```

Wrangler sees nothing applied and runs `init` on a database that already has its tables, so the first `create table` fails.

**Right**

```sh
bun run db:generate <name>   # Reylo Migrate writes the migration from reylo/schema.sql
bun run db:migrate           # the handover, then wrangler d1 migrations apply --local
```

`scripts/d1-handover.sql` records `init` as applied when Drizzle's history holds exactly its five migrations, and drops that history. On a database with no Drizzle history, or one already handed over, it changes nothing; any other history it drops without recording anything. The deploy job runs it before `--remote` the same way. A local D1 the handover can't record fails the apply: delete `.wrangler/state/v3/d1` and run `bun run db:migrate` again. `db:generate` with no schema change still writes a migration, an empty one for data changes: delete it if you didn't mean one.

## D1's `exec()` takes each line as a statement

`exec()` looks like the way to run a migration file on a test suite's D1.

**Wrong**

```ts
await binding.exec(await readFile("reylo/migrations/20261209131423_init.sql", "utf8"));
```

It fails on the first line, `create table accounts (`, with `incomplete input`: every multi-line statement breaks it.

**Right**

```ts
import { applyMigrations } from "@/shared/db/__testing__";

await applyMigrations(binding); // each file split into statements, run in one batch()
```

## A payload that follows its format can still fail on a phone scanner

Scanners don't always follow the formats they read. An event escaped as RFC 5545 asks shows `\,` and `\n` on screen, a UTC time lands an hour early, and a `VCALENDAR` wrapper turns the event into plain text on some phones. Unit tests can't see this. Before changing an encoder, read [SCANNER_COMPATIBILITY.md](./SCANNER_COMPATIBILITY.md); `src/qr-code/domain/scanner-compatibility.test.ts` fails on the traps it lists.

## A server-only import in a module a client component reads crashes Turbopack

A client component can import a value, not just a type, from a module that also holds server code, such as `NEXT_FIELD` from `settings-handlers.ts` into the code form. Everything that module imports then goes into the browser bundle.

**Wrong**

```ts
// settings-handlers.ts, which code-form.tsx ("use client") imports NEXT_FIELD from
import { setContextAccountId } from "@/shared/observability";
```

`@/shared/observability` keeps the log context on `AsyncLocalStorage` from `node:async_hooks`. Lint, the type check and every test passed, but under `next dev` Turbopack panicked on each page that renders the code form ("the chunking context (unknown) does not support external modules (request: node:async_hooks)") and answered 500.

**Right**

Keep server-only imports out of any module a client component imports a value from: put that code in a module only the server imports, as `handleDeleteAccount` sits beside `handleSignOut` in `session-handlers.ts`. A type-only import (`import type`) is erased and carries nothing into the bundle. After moving code between handler modules, load the pages that use it on `bun run dev`.
