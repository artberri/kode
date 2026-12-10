import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { InMemoryRedirectDirectory } from "./in-memory-redirect-directory";
import { InMemoryShortLinkRepository } from "./in-memory-short-link-repository";
import { ScriptedRandomSource } from "./scripted-random-source";

// The short-links slice's fakes wired together for its tests, sharing one clock.

/** Every fake a short-link use case needs, with the clock at `now`. */
export function shortLinkDependencies(now: Date) {
	return {
		links: new InMemoryShortLinkRepository(),
		directory: new InMemoryRedirectDirectory(),
		random: new ScriptedRandomSource(),
		clock: new FixedClock(now),
		logger: new InMemoryLogger(),
	};
}
