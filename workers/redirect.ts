// The redirect Worker's entry (docs/decisions/0006-redirect-worker.md), on kode.eus/k/* and /q/*.
// For now it answers 404 to every path, so its routes can be checked in production before any short
// link redirects.

/** The methods a short link answers; any other gets 405. */
const ALLOWED_METHODS = "GET, HEAD";

export default {
	fetch(request: Request) {
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response(null, { status: 405, headers: { Allow: ALLOWED_METHODS } });
		}
		return new Response(null, { status: 404 });
	},
} satisfies ExportedHandler<RedirectEnv>;
