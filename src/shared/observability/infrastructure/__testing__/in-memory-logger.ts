import type { Logger } from "../../application/logger";
import type { LogEntry } from "../../domain/log-entry";

/** A logger that keeps its entries instead of writing them, for tests. */
export class InMemoryLogger implements Logger {
	readonly entries: LogEntry[] = [];

	log(entry: LogEntry): void {
		this.entries.push(entry);
	}
}
