import type { Logger } from "../application/logger";
import { contextAccountId } from "../application/request-context";
import { formatLogLine, type LogEntry } from "../domain/log-entry";

/** The part of `console` the logger writes to. */
export type LogConsole = Pick<Console, "error" | "log">;

/**
 * Writes each entry as one JSON line to Workers Logs, with the request's account id, and an
 * entry whose outcome is `error` as an error (docs/decisions/0017-logging.md).
 */
export class ConsoleLogger implements Logger {
	readonly #console: LogConsole;

	constructor(output: LogConsole = console) {
		this.#console = output;
	}

	log(entry: LogEntry): void {
		const line = formatLogLine(entry, contextAccountId());
		if (entry.outcome === "error") {
			this.#console.error(line);
		} else {
			this.#console.log(line);
		}
	}
}
