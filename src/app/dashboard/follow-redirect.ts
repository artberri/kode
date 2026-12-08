import { headers } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Sends the browser where a Server Action's handler says. A form posted with JavaScript (Next.js's
 * `Next-Action` header) gets the page back and loads it in full itself (`useFullPageRedirect`): a
 * `redirect()` would have Next.js fetch that page on the server, which can miss the app host's
 * rewrite (docs/FOOTGUNS.md). One posted without JavaScript gets a plain 303. `redirect` throws.
 */
export async function follow<Result extends object>(result: Result): Promise<Result> {
	if (
		"redirectTo" in result &&
		typeof result.redirectTo === "string" &&
		!(await headers()).has("next-action")
	) {
		redirect(result.redirectTo);
	}
	return result;
}
