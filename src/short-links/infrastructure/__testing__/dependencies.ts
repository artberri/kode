// oxlint-disable import/max-dependencies -- it wires every fake of the slice, one import each

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { RecordingEventPublisher } from "@/shared/events/infrastructure/__testing__/recording-event-publisher";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { FakeReportBotCheck } from "./fake-report-bot-check";
import { InMemoryAbuseReportRepository } from "./in-memory-abuse-report-repository";
import { InMemoryBlocklistRepository } from "./in-memory-blocklist-repository";
import { InMemoryDestinationChecker } from "./in-memory-destination-checker";
import { InMemoryRedirectDirectory } from "./in-memory-redirect-directory";
import { InMemoryReportLimiter } from "./in-memory-report-limiter";
import { InMemoryShortLinkCreationLog } from "./in-memory-short-link-creation-log";
import { InMemoryShortLinkRepository } from "./in-memory-short-link-repository";
import { ScriptedRandomSource } from "./scripted-random-source";

// The short-links slice's fakes wired together for its tests, sharing one clock.

/** Every fake a short-link use case needs, with the clock at `now`. */
export function shortLinkDependencies(now: Date) {
	const links = new InMemoryShortLinkRepository();
	const clock = new FixedClock(now);
	return {
		links,
		creations: new InMemoryShortLinkCreationLog(),
		reports: new InMemoryAbuseReportRepository(links),
		directory: new InMemoryRedirectDirectory(),
		random: new ScriptedRandomSource(),
		checker: new InMemoryDestinationChecker(),
		blocklist: new InMemoryBlocklistRepository(),
		botCheck: new FakeReportBotCheck(),
		// 5 a minute, as wrangler.jsonc sets `REPORT_LIMITER`.
		reportLimiter: new InMemoryReportLimiter(5, clock),
		events: new RecordingEventPublisher(),
		clock,
		logger: new InMemoryLogger(),
	};
}
