import type { ShortLink } from "../domain/short-link";
import { parseShortLinkCode } from "../domain/short-link-code";
import type { ShortLinkRepository } from "./short-link-repository";

/**
 * The link under the code, as typed in an address, when the account owns it; `undefined` when it
 * doesn't, when no link holds the code, or when the text can't be a code. The use cases answer all
 * three alike, `not-found`, so nobody learns which codes other accounts hold.
 */
export async function findOwnedShortLink(
	links: ShortLinkRepository,
	accountId: string,
	code: string,
): Promise<ShortLink | undefined> {
	const parsed = parseShortLinkCode(code);
	if (parsed.status === "invalid") {
		return undefined;
	}
	const link = await links.findByCode(parsed.code);
	return link?.accountId === accountId ? link : undefined;
}
