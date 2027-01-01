import { Query } from "@/shared/building-blocks";

import { type ShortLinkCode, storedShortLinkCode } from "../domain/short-link-code";
import type { RedirectDirectory } from "./redirect-directory";

export interface ResolveRedirectInput {
	/** The request's path, as the URL encodes it: `/k/<code>` or `/q/<code>`, in any case. */
	readonly path: string;
}

/** Where a short link sends its visitor. */
export type ResolveRedirectResult =
	| {
			readonly status: "redirect";
			readonly location: string;
			readonly shortLinkId: string;
	  }
	| { readonly status: "paused" | "blocked"; readonly code: string }
	| { readonly status: "not-found" };

/**
 * The prefix, either case, then a segment that could be a code, with at most one trailing slash.
 * A code is never longer than 30 characters, so a longer segment is no code worth looking up.
 */
const SHORT_LINK_PATH = /^\/[kq]\/([a-z0-9-]{1,30})\/?$/u;

/** The code a short link's path names, lowercased, as QR codes print it in capitals. */
function codeInPath(path: string): ShortLinkCode | undefined {
	const match = SHORT_LINK_PATH.exec(path.toLowerCase());
	return match?.[1] === undefined ? undefined : storedShortLinkCode(match[1]);
}

/**
 * What a visit to a short link answers, read from its redirect entry alone, so it keeps working
 * when the app and D1 are down (docs/decisions/0006-redirect-worker.md).
 */
export class ResolveRedirect extends Query<ResolveRedirectInput, ResolveRedirectResult> {
	readonly #directory: RedirectDirectory;

	constructor(directory: RedirectDirectory) {
		super();
		this.#directory = directory;
	}

	protected async handle({ path }: ResolveRedirectInput): Promise<ResolveRedirectResult> {
		const code = codeInPath(path);
		const entry = code === undefined ? undefined : await this.#directory.get(code);
		if (code === undefined || entry === undefined) {
			return { status: "not-found" };
		}
		return entry.status === "active"
			? { status: "redirect", location: entry.destination, shortLinkId: entry.shortLinkId }
			: { status: entry.status, code };
	}
}
