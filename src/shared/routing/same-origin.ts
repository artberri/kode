// The dashboard's own check against cross-site requests (docs/decisions/0008): Next.js refuses a
// Server Action whose Origin is foreign, but lets one with no Origin through, so every handler on
// the app host calls this first.

interface AppHostRequest {
	/** The request's `Origin` header, or null when it has none. */
	readonly origin: string | null;
	/** The request's `Host` header, port included, or null when it has none. */
	readonly host: string | null;
	/** The app host's name, without a port: `appHostFor(isDev)`. */
	readonly appHost: string;
}

/**
 * Whether a state-changing request came from a page on the app host: its `Origin` is present and
 * names the host the request was sent to, port included, and that host is the app host.
 */
export function isAppHostRequest({ origin, host, appHost }: AppHostRequest): boolean {
	if (origin === null || host === null || !URL.canParse(origin)) {
		return false;
	}
	const url = new URL(origin);
	return url.host === host && url.hostname === appHost;
}

/**
 * Whether a state-changing request came from a page on the host it was sent to, whichever host
 * that is: its `Origin` is present and names that host, port included. For the site's forms, which
 * have no host of their own to check against.
 */
export function isSameOriginRequest({
	origin,
	host,
}: Pick<AppHostRequest, "origin" | "host">): boolean {
	if (origin === null || host === null || !URL.canParse(origin)) {
		return false;
	}
	return new URL(origin).host === host;
}
