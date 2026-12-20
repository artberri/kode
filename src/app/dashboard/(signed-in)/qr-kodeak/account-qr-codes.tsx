import { ListLinkQrDesigns } from "@/qr-code/application/list-link-qr-designs";
import type { QrCodeEntry } from "@/qr-code/infrastructure/ui/qr-code-card";
import { ListShortLinks } from "@/short-links/application/list-short-links";
import { linkName } from "@/short-links/infrastructure/ui/link-name";
import { StatusPill } from "@/short-links/infrastructure/ui/status-pill";
import { linkQrPagePath } from "@/short-links/infrastructure/web/paths";

import { requestContainer } from "../../container";

/**
 * A page of the account's QR codes: the links with a saved design, searched and paged as the
 * links are. qr-code knows the designs and short-links the links; this joins them.
 */
export async function accountQrCodes(
	accountId: string,
	{ search, after }: { readonly search: string; readonly after: string | undefined },
) {
	const container = requestContainer();
	const { designs } = await container.get(ListLinkQrDesigns).execute({ accountId });
	const designOf = new Map(designs.map(({ code, design }) => [code, design]));
	const result = await container
		.get(ListShortLinks)
		.execute({ accountId, search, after, codes: [...designOf.keys()] });
	const codes = result.links.flatMap((link): readonly QrCodeEntry[] => {
		const design = designOf.get(link.code);
		return design === undefined
			? []
			: [
					{
						code: link.code,
						name: linkName(link),
						destination: link.destination,
						design,
						designHref: linkQrPagePath(link.code),
						status: <StatusPill status={link.status} />,
						blocked: link.status === "blocked",
					},
				];
	});
	return { codes, total: result.total, next: result.next };
}
