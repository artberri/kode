import { type LogEntry, log } from "@/shared/observability";

import type { Logger } from "../application/logger";

/** Writes to Workers Logs through the shared `log` (docs/decisions/0017-logging.md). */
export class SharedLogger implements Logger {
	log(entry: LogEntry): void {
		log(entry);
	}
}
