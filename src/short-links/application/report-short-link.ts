import { type Clock, Command } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";
import { ipRateKey } from "@/shared/network/ip-rate-key";
import type { Logger } from "@/shared/observability";

import { AbuseReport } from "../domain/abuse-report";
import { parseReportDetails } from "../domain/report-details";
import type { AbuseReportRepository } from "./abuse-report-repository";
import type { ReportBotCheck } from "./report-bot-check";
import type { ReportLimiter } from "./report-limiter";
import type { ShortLinkRepository } from "./short-link-repository";

export interface ReportShortLinkInput {
	/** The short link's address as typed, or its bare code. Never logged. */
	readonly address: string;
	/** The reason the form posted. */
	readonly reason: string;
	/** As typed, if anything. Never logged. */
	readonly description?: string | undefined;
	/** The token the form's bot check gave the browser. */
	readonly botToken: string;
	/** The reporter's IP, used for the limit and the bot check and kept nowhere. Never logged. */
	readonly ip?: string | undefined;
}

/**
 * What reporting a short link answers. `reported` is the same for a link that exists and one that
 * doesn't, so the form doesn't tell which codes exist.
 */
export type ReportShortLinkResult =
	| { readonly status: "reported" }
	| { readonly status: "invalid-address" }
	| { readonly status: "invalid-reason" }
	| { readonly status: "description-too-long" }
	| { readonly status: "rate-limited" }
	| { readonly status: "bot-check-failed" };

/**
 * Takes a report about a short link, from anyone: it checks what was typed, the per-IP limit and the
 * bot check, in that order, so a typo doesn't spend the token and a flood from one IP costs no call
 * to Cloudflare. The report of a code no link holds, or of a link deleted meanwhile, is dropped and
 * answered the same. Nothing about the reporter is kept, and the log line holds neither the code
 * nor the description.
 */
export class ReportShortLink extends Command<ReportShortLinkInput, ReportShortLinkResult> {
	protected readonly event = "short_links.report_short_link";
	readonly #links: ShortLinkRepository;
	readonly #reports: AbuseReportRepository;
	readonly #botCheck: ReportBotCheck;
	readonly #limiter: ReportLimiter;

	constructor(
		links: ShortLinkRepository,
		reports: AbuseReportRepository,
		botCheck: ReportBotCheck,
		limiter: ReportLimiter,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#links = links;
		this.#reports = reports;
		this.#botCheck = botCheck;
		this.#limiter = limiter;
	}

	protected async handle(input: ReportShortLinkInput): Promise<ReportShortLinkResult> {
		const details = parseReportDetails(input);
		if (details.status === "invalid") {
			return { status: details.reason };
		}
		if (!(await this.#limiter.allow(ipRateKey(input.ip)))) {
			this.logger.log({
				event: "short_links.check_rate_limit",
				outcome: "refused",
				reason: "rate-limit-ip",
			});
			return { status: "rate-limited" };
		}
		const checked = await this.#botCheck.verify(input.botToken, input.ip);
		if (!checked.passed) {
			this.logger.log({
				event: "short_links.check_bot",
				outcome: "failed",
				reason: "bot-check",
				...(checked.code === undefined ? {} : { code: checked.code }),
			});
			return { status: "bot-check-failed" };
		}
		const link = await this.#links.findByCode(details.code);
		if (link !== undefined) {
			const now = this.clock.now();
			await this.#reports.save(
				AbuseReport.create({
					id: uuidv7(now.getTime()),
					shortLinkId: link.id,
					reason: details.reason,
					description: details.description,
					createdAt: now,
				}),
			);
		}
		return { status: "reported" };
	}
}
