import type { LogEntry } from "../domain/log-entry";
import type { Logger } from "./logger";
import { runInSomeContext } from "./request-context";

interface RunCommandOptions {
	/** The use case's logger, which writes the line. */
	readonly logger: Logger;
	readonly now?: () => number;
}

/**
 * Runs a command and logs exactly one line for it: its name, the `status` of its result as the
 * outcome, how long it took, and the result's `count` when it has one (how many rows a job deleted). A command that throws is logged with the outcome `error` and
 * the error's kind (its `name`, never its message, which may hold personal data), and the
 * exception reaches the caller. It runs in the current request context, or in a fresh one outside
 * a request, so the line carries the account's id once the command or the request sets it.
 */
export async function runCommand<
	Result extends { readonly status: string; readonly count?: number },
>(
	event: LogEntry["event"],
	command: () => Promise<Result>,
	{ logger, now = Date.now }: RunCommandOptions,
): Promise<Result> {
	return await runInSomeContext(async () => {
		const startedAt = now();
		try {
			const result = await command();
			logger.log({
				event,
				outcome: result.status,
				durationMs: now() - startedAt,
				...(result.count === undefined ? {} : { count: result.count }),
			});
			return result;
		} catch (error) {
			logger.log({
				event,
				outcome: "error",
				durationMs: now() - startedAt,
				reason: error instanceof Error ? error.name : "unknown",
			});
			throw error;
		}
	});
}
