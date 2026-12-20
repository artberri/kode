import { isAppHostRequest } from "@/shared/routing/same-origin";

import type { SaveLinkQrDesign } from "../../application/save-link-qr-design";

/** What a handler needs from the request it runs in, as the dashboard's other handlers do. */
export interface DesignRequest {
	/** The signed-in account, which the action has read from the session. */
	readonly accountId: string;
	readonly headers: { get(name: string): string | null };
	/** The app host's name, without a port. */
	readonly appHost: string;
}

/**
 * Says which code the account's link is under, or `undefined` when the account has no such link:
 * short-links knows, the route supplies it, so this slice never imports short-links.
 */
export type OwnedLinkCode = (accountId: string, code: string) => Promise<string | undefined>;

/**
 * What saving a design answers: `saved`, `invalid` for a design the designer can't make,
 * `not-found` for a link the account doesn't own, `refused` for a post from another origin.
 * `signed-out` is the action's.
 */
export interface SaveLinkQrDesignAnswer {
	readonly status: "saved" | "invalid" | "not-found" | "refused" | "signed-out";
}

/**
 * Saves the design of the account's link. The save use case can't see short links, so the route
 * first checks the link is the account's, and the answer is `not-found` alike for an unknown code
 * and another account's.
 */
export async function handleSaveLinkQrDesign(
	useCase: Pick<SaveLinkQrDesign, "execute">,
	ownedLinkCode: OwnedLinkCode,
	input: { readonly code: string; readonly design: unknown },
	request: DesignRequest,
): Promise<SaveLinkQrDesignAnswer> {
	const { headers, appHost, accountId } = request;
	if (!isAppHostRequest({ origin: headers.get("origin"), host: headers.get("host"), appHost })) {
		return { status: "refused" };
	}
	const code = await ownedLinkCode(accountId, input.code);
	if (code === undefined) {
		return { status: "not-found" };
	}
	const result = await useCase.execute({ accountId, code, design: input.design });
	return { status: result.status };
}
