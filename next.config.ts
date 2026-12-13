import { readdirSync } from "node:fs";

import createMDX from "@next/mdx";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

import { SIGN_IN_PAGE, SIGN_UP_PAGE } from "./src/accounts/infrastructure/web/paths";
import { appHostFor, hostRouting } from "./src/shared/routing/host-routing";
import { REPORT_PAGE } from "./src/short-links/infrastructure/web/paths";

const isDev = process.env.NODE_ENV === "development";

// Under `next dev` only: its dev tools and error overlay put inline <style> blocks on every page,
// which 'self' blocks, filling the console. Production pages have no inline styles.
const devStyles = isDev ? " 'unsafe-inline'" : "";

// Allow-list of what the site's pages load, all same-origin. Review it with docs/SECURITY_HEADERS.md
// whenever a page loads something new (a script, style, font, image or connection) or serves user
// content.
const siteContentSecurityPolicy = [
	"default-src 'self'",
	// 'unsafe-inline' for the inline scripts Next.js hydrates with; a nonce would make every page
	// dynamic. React needs 'unsafe-eval' only under `next dev`.
	`script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
	`style-src 'self'${devStyles}`,
	// data: for the sample QR code, blob: for rasterising and downloading exports.
	"img-src 'self' data: blob:",
	"font-src 'self'",
	"connect-src 'self'",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join("; ");

// The dashboard's own allow-list, on app.kode.eus. It starts as the site's, but is kept apart so what
// the dashboard needs later never loosens the site. `extraScript` and `frames` are for the pages
// that load Turnstile.
function dashboardPolicy({ extraScript = "", frames = "" } = {}): string {
	return [
		"default-src 'self'",
		`script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${extraScript}`,
		`style-src 'self'${devStyles}`,
		"img-src 'self' data: blob:",
		"font-src 'self'",
		"connect-src 'self'",
		...(frames === "" ? [] : [`frame-src ${frames}`]),
		"object-src 'none'",
		"base-uri 'none'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	].join("; ");
}

const dashboardContentSecurityPolicy = dashboardPolicy();

// The pages with a bot check (the sign-up and sign-in pages, and the site's /salatu) load Turnstile's
// script, which runs its challenge in a frame from the same origin: an exception to 0001, in
// docs/decisions/0026-turnstile-bot-check.md. The site's has the same directives as the dashboard's.
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
const botCheckContentSecurityPolicy = dashboardPolicy({
	extraScript: ` ${TURNSTILE_ORIGIN}`,
	frames: TURNSTILE_ORIGIN,
});
const siteBotCheckContentSecurityPolicy = botCheckContentSecurityPolicy;

// One app on two hosts, kode.eus and app.kode.eus: see docs/decisions/0008.
const appHost = appHostFor(isDev);
const routing = hostRouting({
	appHost,
	appOrigin: isDev ? `http://${appHost}:${process.env["PORT"] ?? "3000"}` : `https://${appHost}`,
	siteOrigin: isDev ? `http://localhost:${process.env["PORT"] ?? "3000"}` : "https://kode.eus",
	sitePages: ["/baldintzak", "/pribatutasuna", REPORT_PAGE],
	// Read when the config loads, so a file added to public/ is never rewritten on the app host.
	publicEntries: readdirSync("public"),
	siteContentSecurityPolicy,
	dashboardContentSecurityPolicy,
	botCheckPages: [SIGN_UP_PAGE, SIGN_IN_PAGE],
	botCheckContentSecurityPolicy,
	siteBotCheckPages: [REPORT_PAGE],
	siteBotCheckContentSecurityPolicy,
});

const nextConfig: NextConfig = {
	poweredByHeader: false,
	rewrites() {
		return Promise.resolve(routing.rewrites);
	},
	redirects() {
		return Promise.resolve(routing.redirects);
	},
	headers() {
		return Promise.resolve(routing.headers);
	},
	turbopack: {
		rules: {
			"*.css": {
				loaders: ["@tailwindcss/turbopack"],
				as: "*.css",
			},
		},
	},
};

// Long documents, such as the terms and the privacy policy, are MDX files that their pages import
// (docs/decisions). Turbopack takes remark and rehype plugins only by name: it can't be handed functions.
const withMDX = createMDX({
	options: {
		remarkPlugins: ["remark-gfm"],
		rehypePlugins: ["rehype-slug"],
	},
});

export default withMDX(nextConfig);

// Exposes Cloudflare bindings to `getCloudflareContext()` while running `next dev`.
void initOpenNextCloudflareForDev();
