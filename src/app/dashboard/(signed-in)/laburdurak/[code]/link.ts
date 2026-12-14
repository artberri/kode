import { notFound } from "next/navigation";
import { cache } from "react";

import { GetShortLink } from "@/short-links/application/get-short-link";
import type { ShortLinkView } from "@/short-links/application/short-link-view";

import { requestContainer } from "../../../container";
import { signedInSession } from "../../session";

/**
 * The signed-in account's link under the page's code, or the 404 page: alike for an unknown code
 * and another account's. `cache` reads it once per request, for the page and its metadata.
 */
export const ownedLink = cache(async (code: string): Promise<ShortLinkView> => {
	const session = await signedInSession();
	const result = await requestContainer()
		.get(GetShortLink)
		.execute({ accountId: session.accountId, code: decodeURIComponent(code) });
	if (result.status === "not-found") {
		notFound();
	}
	return result.link;
});
