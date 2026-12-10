import type { ReportBotCheck, ReportBotCheckResult } from "../../application/report-bot-check";

/** The one token the fake accepts, as a form that passed the challenge posts it. */
export const PASSING_REPORT_BOT_TOKEN = "passing-bot-token";

/** A bot check that passes `PASSING_REPORT_BOT_TOKEN` and fails any other token. It keeps every check it was asked for. */
export class FakeReportBotCheck implements ReportBotCheck {
	readonly checked: { readonly token: string; readonly ip: string | undefined }[] = [];

	async verify(token: string, ip?: string): Promise<ReportBotCheckResult> {
		this.checked.push({ token, ip });
		if (token === PASSING_REPORT_BOT_TOKEN) {
			return await Promise.resolve({ passed: true });
		}
		return await Promise.resolve({
			passed: false,
			code: token === "" ? "missing-input-response" : "invalid-input-response",
		});
	}
}
