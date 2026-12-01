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

## Wrangler's `d1 migrations` commands rerun every migration

Wrangler's D1 commands look for migrations in `migrations/` by default, the folder drizzle-kit writes to, so they find the files and look like the right tool ([decision 0011](decisions/0011-drizzle-d1.md)).

**Wrong**

```sh
bunx wrangler d1 migrations apply kode --local     # or --remote
```

Wrangler records what it applied in its own table, `d1_migrations`, and never reads Drizzle's `__drizzle_migrations`. On a database Drizzle has migrated, it sees nothing applied and runs every file again: the first `CREATE TABLE` fails, or, worse, a statement that can run twice does. Drizzle, in turn, doesn't see what Wrangler applied.

**Right**

```sh
bun run db:generate   # writes the migration from the schema
bun run db:migrate    # applies it to the local D1
```

The remote D1 is migrated only by the deploy job, with `drizzle-kit migrate`. Never run Wrangler's `d1 migrations` commands on this database, locally or remotely.

## A payload that follows its format can still fail on a phone scanner

Scanners don't always follow the formats they read. An event escaped as RFC 5545 asks shows `\,` and `\n` on screen, a UTC time lands an hour early, and a `VCALENDAR` wrapper turns the event into plain text on some phones. Unit tests can't see this. Before changing an encoder, read [SCANNER_COMPATIBILITY.md](./SCANNER_COMPATIBILITY.md); `src/qr-code/domain/scanner-compatibility.test.ts` fails on the traps it lists.
