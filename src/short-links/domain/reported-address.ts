import { parseShortLinkCode, type ShortLinkCode } from "./short-link-code";

/** `kode.eus/k/<code>` or `kode.eus/q/<code>`, with an optional scheme and `www.`, and a trailing slash. */
const ADDRESS = /^(?:https?:\/\/)?(?:www\.)?kode\.eus\/[kq]\/([^/?#]+)\/?$/iu;

/**
 * The code a reporter typed: the short link's address, as `kode.eus/k/<code>` or `kode.eus/q/<code>`
 * with or without `https://`, or the bare code. `undefined` for anything else, and for a code that
 * could never have been issued, such as a reserved one.
 */
export function parseReportedCode(input: string): ShortLinkCode | undefined {
	const typed = input.trim();
	const code = ADDRESS.exec(typed)?.[1] ?? typed;
	const parsed = parseShortLinkCode(code);
	return parsed.status === "valid" ? parsed.code : undefined;
}
