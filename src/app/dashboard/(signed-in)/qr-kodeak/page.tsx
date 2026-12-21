import type { Metadata } from "next";

import { QrCodesView } from "@/qr-code/infrastructure/ui/qr-codes-view";
import { QR_CODES_PAGE } from "@/qr-code/infrastructure/web/paths";
import { m } from "@/shared/i18n/paraglide/messages";
import { NEXT_PAGE_PARAM, SEARCH_PARAM } from "@/short-links/infrastructure/web/paths";

import { signedInSession } from "../session";
import { accountQrCodes } from "./account-qr-codes";
import { GeneratorPanel } from "./generator-panel";

// /qr-kodeak: the account's dynamic QR codes, the links with a saved design. qr-code knows the
// designs and short-links the links; this route joins them, and the free generator's panel stays
// under the list, on the site's host.

export function generateMetadata(): Metadata {
	return {
		title: m.dashboard_nav_qr_codes(),
		// The app host also sends X-Robots-Tag: noindex; this covers a page saved or served without it.
		robots: { index: false },
	};
}

/** A query parameter's one value: the first when it is repeated, `undefined` when it is missing. */
function single(value: string | readonly string[] | undefined): string | undefined {
	return typeof value === "string" ? value : value?.[0];
}

/** The next page's address, keeping the search. */
function nextPageHref(search: string, next: string): string {
	const query = new URLSearchParams();
	if (search !== "") {
		query.set(SEARCH_PARAM, search);
	}
	query.set(NEXT_PAGE_PARAM, next);
	return `${QR_CODES_PAGE}?${query.toString()}`;
}

export default async function QrCodes({ searchParams }: PageProps<"/dashboard/qr-kodeak">) {
	const session = await signedInSession();
	const query = await searchParams;
	const search = single(query[SEARCH_PARAM])?.trim() ?? "";
	const { codes, total, next } = await accountQrCodes(session.accountId, {
		search,
		after: single(query[NEXT_PAGE_PARAM]),
	});
	return (
		<div className="flex flex-col gap-space-8">
			<QrCodesView
				codes={codes}
				total={total}
				nextHref={next === undefined ? undefined : nextPageHref(search, next)}
				search={search}
				searchName={SEARCH_PARAM}
			/>
			<GeneratorPanel />
		</div>
	);
}
