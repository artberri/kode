import { verifyTurnstileToken } from "@/shared/bot-check/verify-turnstile-token";

import type { ReportBotCheck, ReportBotCheckResult } from "../application/report-bot-check";

/** Turnstile's server-side check of the report form's token, under the widget's secret (docs/decisions/0026-turnstile-bot-check.md). */
export class TurnstileReportBotCheck implements ReportBotCheck {
	readonly #secret: string;

	constructor(secret: string) {
		this.#secret = secret;
	}

	async verify(token: string, ip?: string): Promise<ReportBotCheckResult> {
		return await verifyTurnstileToken(this.#secret, token, ip);
	}
}
