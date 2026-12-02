import type { LogEntry } from "@/shared/observability";

/**
 * Writes what a use case's status can't carry (why a challenge failed, a provider's error code),
 * and the command's own line. Entries are the closed `LogEntry`, so nothing personal fits.
 */
export interface Logger {
	log(entry: LogEntry): void;
}
