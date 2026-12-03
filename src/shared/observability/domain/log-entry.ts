/**
 * One log entry. The list of fields is closed on purpose: there is no free-form field, so an email
 * address, an IP, a token, a code or a session id has nowhere to go (docs/decisions/0017-logging.md).
 * The account's id comes from the request context, never from the caller.
 */
export interface LogEntry {
	/** `<slice>.<command_in_snake_case>`, such as `accounts.request_sign_in`. */
	readonly event: `${string}.${string}`;
	/** The command's result status, or `error` when it threw. */
	readonly outcome?: string;
	readonly durationMs?: number;
	/** Why an outcome happened, as a fixed token (`wrong-code`, `expired`), never a message. */
	readonly reason?: string;
	/** An error code from a provider. */
	readonly code?: string;
	readonly count?: number;
}

const FIELDS = ["event", "outcome", "durationMs", "reason", "code", "count"] as const;

/** The JSON line for an entry: its known fields only, plus the signed-in account's id, if any. */
export function formatLogLine(entry: LogEntry, accountId?: string): string {
	const line: Record<string, string | number> = {};
	for (const field of FIELDS) {
		const value = entry[field];
		if (value !== undefined) {
			line[field] = value;
		}
	}
	if (accountId !== undefined) {
		line["accountId"] = accountId;
	}
	return JSON.stringify(line);
}
