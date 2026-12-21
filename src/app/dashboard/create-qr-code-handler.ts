import type { SaveLinkQrDesign } from "@/qr-code/application/save-link-qr-design";
import { defaultDesign } from "@/qr-code/domain/qr-design";
import type { Logger } from "@/shared/observability";
import type { CreateShortLink } from "@/short-links/application/create-short-link";
import type { ShortLinkRequest } from "@/short-links/infrastructure/web/link-list-handlers";
import {
	handleCreate,
	type ShortLinkFormAnswer,
} from "@/short-links/infrastructure/web/link-page-handlers";
import { linkQrPagePath } from "@/short-links/infrastructure/web/paths";

// "Sortu QR kodea": the new-link form's post, which also saves the link's first design. It joins
// two slices, so it lives with the routes that wire them (docs/ARCHITECTURE.md).

export interface CreateQrCodeUseCases {
	readonly createShortLink: Pick<CreateShortLink, "execute">;
	readonly saveLinkQrDesign: Pick<SaveLinkQrDesign, "execute">;
	readonly logger: Pick<Logger, "log">;
	/** The words on the default design's frame, in the page's language. */
	readonly frameText: string;
}

/**
 * Creates the link exactly as the full form does, then saves the default design with it and opens
 * the link's QR kodea tab. When the link exists but its design can't be saved, the person still
 * lands on the tab, which opens in the default design, and the failure is logged.
 */
export async function handleCreateQrCode(
	{ createShortLink, saveLinkQrDesign, logger, frameText }: CreateQrCodeUseCases,
	form: FormData,
	request: ShortLinkRequest,
): Promise<ShortLinkFormAnswer> {
	let createdCode: string | undefined;
	const answer = await handleCreate(
		{
			execute: async (input) => {
				const result = await createShortLink.execute(input);
				if (result.status === "created") {
					createdCode = result.code;
				}
				return result;
			},
		},
		form,
		request,
	);
	if (answer.status !== "created" || createdCode === undefined) {
		return answer;
	}
	let saved = false;
	try {
		const result = await saveLinkQrDesign.execute({
			accountId: request.accountId,
			code: createdCode,
			design: defaultDesign(frameText),
		});
		saved = result.status === "saved";
	} catch {
		saved = false;
	}
	if (!saved) {
		logger.log({ event: "qr_code.create_qr_code", outcome: "design-not-saved" });
	}
	return { status: "created", redirectTo: linkQrPagePath(createdCode) };
}
