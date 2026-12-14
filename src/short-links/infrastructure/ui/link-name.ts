import type { ShortLinkView } from "../../application/short-link-view";

/** What names a link to its owner: its title, or its destination's host when it has none. */
export function linkName({
	title,
	destination,
}: Pick<ShortLinkView, "title" | "destination">): string {
	return title ?? new URL(destination).hostname;
}
