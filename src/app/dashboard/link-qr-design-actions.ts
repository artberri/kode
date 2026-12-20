"use server";

// oxlint-disable import/max-dependencies -- it wires the session check, the cache refresh and the save with its ownership check to the request, one import each

import { refresh } from "next/cache";
import { headers } from "next/headers";

import { CurrentSession } from "@/accounts/application/current-session";
import { guardDashboard } from "@/accounts/infrastructure/web/session-handlers";
import { SaveLinkQrDesign } from "@/qr-code/application/save-link-qr-design";
import {
	handleSaveLinkQrDesign,
	type OwnedLinkCode,
	type SaveLinkQrDesignAnswer,
} from "@/qr-code/infrastructure/web/save-link-qr-design-handler";
import { runWithContext } from "@/shared/observability";
import { appHostFor } from "@/shared/routing/host-routing";
import { GetShortLink } from "@/short-links/application/get-short-link";

import { requestContainer } from "./container";
import { cookieJar } from "./request-context";

/** Asks short-links whether the account owns the link, which the qr-code slice can't see. */
const ownedLinkCode =
	(getShortLink: GetShortLink): OwnedLinkCode =>
	async (accountId, code) => {
		const result = await getShortLink.execute({ accountId, code });
		return result.status === "found" ? result.link.code : undefined;
	};

/**
 * The QR kodea tab's "Gorde diseinua", and the save before a download.
 * It posts the design the browser holds: the qr-code slice checks it.
 * A signed-out browser gets `signed-out`, and the tab says the design wasn't saved.
 */
export async function saveLinkQrDesign(
	code: string,
	design: unknown,
): Promise<SaveLinkQrDesignAnswer> {
	return await runWithContext(async () => {
		const container = requestContainer();
		const guard = await guardDashboard(container.get(CurrentSession), await cookieJar());
		if (guard.status === "signed-out") {
			return { status: "signed-out" };
		}
		const answer = await handleSaveLinkQrDesign(
			container.get(SaveLinkQrDesign),
			ownedLinkCode(container.get(GetShortLink)),
			{ code, design },
			{
				accountId: guard.session.accountId,
				headers: await headers(),
				appHost: appHostFor(process.env.NODE_ENV === "development"),
			},
		);
		if (answer.status === "saved") {
			// The page's thumbnails come from the server: draw them in the design just saved.
			refresh();
		}
		return answer;
	});
}
