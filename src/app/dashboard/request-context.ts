import { cookies, headers } from "next/headers";

import type { CookieJar } from "@/accounts/infrastructure/web/cookie-jar";
import type { HandlerContext } from "@/accounts/infrastructure/web/sign-in-handlers";
import { appHostFor } from "@/shared/routing/host-routing";

/** The browser's cookies through `cookies()` from `next/headers`, which only a Server Action can set. */
export async function cookieJar(): Promise<CookieJar> {
	const store = await cookies();
	return {
		get: (name) => store.get(name)?.value,
		set: (name, value, options) => {
			store.set(name, value, options);
		},
	};
}

/** What a handler needs from the request it runs in. */
export async function handlerContext(): Promise<HandlerContext> {
	return {
		cookies: await cookieJar(),
		headers: await headers(),
		appHost: appHostFor(process.env.NODE_ENV === "development"),
	};
}
