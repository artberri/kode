import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { utcDayOf } from "../domain/daily-salt";
import type { Hit, HitKind } from "../domain/hit";
import { parseUserAgent } from "../domain/user-agent";
import { campaignOf, countryOf, languageOf, referrerHostOf, regionOf } from "../domain/visit-facts";
import { visitorHash } from "../domain/visitor-hash";
import type { DailySaltStore } from "./daily-salt-store";
import type { HitRecorder } from "./hit-recorder";

/** A visit to a short link, as the request told it: read in memory, and none of it kept as is. */
export interface RecordHitInput {
	readonly kind: HitKind;
	readonly shortLinkId: string;
	/** The full address visited, of which only the `utm_*` are read. */
	readonly url: string;
	/** Read in memory for the daily visitor hash, and never kept. */
	readonly ipAddress: string | null;
	readonly userAgent: string | null;
	readonly acceptLanguage: string | null;
	readonly referer: string | null;
	readonly country: string | undefined;
	readonly regionCode: string | undefined;
}

export interface RecordHitResult {
	readonly status: "recorded";
}

/** Turns a visit into a hit and records it (docs/STATS_PRIVACY.md lists what it keeps). */
export class RecordHit extends Command<RecordHitInput, RecordHitResult> {
	protected readonly event = "stats.record_hit";
	readonly #recorder: HitRecorder;
	readonly #salts: DailySaltStore;
	readonly #clock: Clock;

	constructor(recorder: HitRecorder, salts: DailySaltStore, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#recorder = recorder;
		this.#salts = salts;
		this.#clock = clock;
	}

	protected async handle(input: RecordHitInput): Promise<RecordHitResult> {
		const hit: Hit = {
			shortLinkId: input.shortLinkId,
			kind: input.kind,
			country: countryOf(input.country),
			region: regionOf(input.country, input.regionCode),
			language: languageOf(input.acceptLanguage),
			referrer: referrerHostOf(input.referer),
			campaign: campaignOf(input.url),
			userAgent: parseUserAgent(input.userAgent),
			visitor: await this.#visitorOf(input),
		};
		this.#recorder.record(hit);
		return { status: "recorded" };
	}

	/** The visitor's hash for today, or empty: a hit without one is still worth recording. */
	async #visitorOf(input: RecordHitInput): Promise<string> {
		if (input.ipAddress === null || input.ipAddress === "") {
			return "";
		}
		try {
			const salt = await this.#salts.find(utcDayOf(this.#clock.now()));
			return salt === undefined
				? ""
				: await visitorHash(
						salt.value,
						input.ipAddress,
						input.userAgent ?? "",
						input.shortLinkId,
					);
		} catch {
			return "";
		}
	}
}
