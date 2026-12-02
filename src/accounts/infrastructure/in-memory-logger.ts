import type { LogEntry } from "@/shared/observability";

import type { Logger } from "../application/logger";

/** A logger that keeps its entries, for tests. */
export class InMemoryLogger implements Logger {
	readonly entries: LogEntry[] = [];

	log(entry: LogEntry): void {
		this.entries.push(entry);
	}
}
