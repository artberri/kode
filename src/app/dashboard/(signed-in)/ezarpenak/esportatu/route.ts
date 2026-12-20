import { CurrentSession } from "@/accounts/application/current-session";
import { ExportAccountData } from "@/accounts/application/export-account-data";
import { ExportQrDesignData } from "@/qr-code/application/export-qr-design-data";
import { Clock } from "@/shared/building-blocks";
import { runWithContext } from "@/shared/observability";
import { ExportShortLinkData } from "@/short-links/application/export-short-link-data";

import { requestContainer } from "../../../container";
import { cookieJar } from "../../../request-context";
import { type ExportPart, handleExport } from "./data-export";

// `/ezarpenak/esportatu` on the app host: the settings page's download link. A Route Handler, so
// the file downloads without JavaScript. A GET only changes nothing and its answer can't be read
// from another site, so it needs no origin check. Each slice adds its part to `parts` here.

export async function GET(): Promise<Response> {
	return await runWithContext(async () => {
		const container = requestContainer();
		const accountData = container.get(ExportAccountData);
		const shortLinkData = container.get(ExportShortLinkData);
		const qrDesignData = container.get(ExportQrDesignData);
		const parts: readonly ExportPart[] = [
			async (accountId) => (await accountData.execute(accountId)) ?? {},
			async (accountId) => await shortLinkData.execute(accountId),
			async (accountId) => await qrDesignData.execute(accountId),
		];
		return await handleExport(
			container.get(CurrentSession),
			await cookieJar(),
			container.get(Clock),
			parts,
		);
	});
}
