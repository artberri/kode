import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { Hit, HitKind } from "../domain/hit";
import { parseUserAgent } from "../domain/user-agent";
import { campaignOf, countryOf, languageOf, referrerHostOf, regionOf } from "../domain/visit-facts";
import type { HitRecorder } from "./hit-recorder";

/** A visit to a short link, as the request told it: read in memory, and none of it kept as is. */
export interface RecordHitInput {
	readonly kind: HitKind;
	readonly shortLinkId: string;
	/** The full address visited, of which only the `utm_*` are read. */
	readonly url: string;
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

	constructor(recorder: HitRecorder, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#recorder = recorder;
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
		};
		this.#recorder.record(hit);
		return await Promise.resolve({ status: "recorded" });
	}
}
