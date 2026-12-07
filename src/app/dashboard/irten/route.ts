import { CurrentSession } from "@/accounts/application/current-session";
import { SignOut } from "@/accounts/application/sign-out";
import { handleSignOut } from "@/accounts/infrastructure/web/session-handlers";
import { runWithContext } from "@/shared/observability";

import { requestContainer } from "../container";
import { handlerContext } from "../request-context";

// `/irten` on the app host: the sign-out form posts here. A Route Handler rather than a Server
// Action, so the form works without JavaScript and the path is the one docs/URLS.md reserves; it
// answers POST only, and Next.js answers any other method with 405. Next.js checks no `Origin` on
// a Route Handler, so the handler does.

export async function POST(): Promise<Response> {
	const result = await runWithContext(async () => {
		const container = requestContainer();
		return await handleSignOut(
			container.get(CurrentSession),
			container.get(SignOut),
			await handlerContext(),
		);
	});
	if (result.status === "refused") {
		return new Response(null, { status: 403 });
	}
	// 303, so the browser follows it with a GET.
	return new Response(null, { status: 303, headers: { Location: result.redirectTo } });
}
