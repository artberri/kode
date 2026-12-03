import { describe, expect, it } from "vitest";

import { runWithContext, setContextAccountId } from "../../application/request-context";
import { ConsoleLogger, type LogConsole } from "../console-logger";

/** A console that keeps what is written to each stream. */
function recordingConsole(): LogConsole & { readonly logs: string[]; readonly errors: string[] } {
	const logs: string[] = [];
	const errors: string[] = [];
	return {
		logs,
		errors,
		log: (line: string) => {
			logs.push(line);
		},
		error: (line: string) => {
			errors.push(line);
		},
	};
}

describe("ConsoleLogger", () => {
	it("writes one JSON line per entry, and an error to the error stream", () => {
		const output = recordingConsole();
		const logger = new ConsoleLogger(output);

		logger.log({ event: "accounts.sign_out", outcome: "signed-out" });
		logger.log({ event: "accounts.sign_out", outcome: "error", reason: "TypeError" });

		expect(output.logs).toStrictEqual(['{"event":"accounts.sign_out","outcome":"signed-out"}']);
		expect(output.errors).toStrictEqual([
			'{"event":"accounts.sign_out","outcome":"error","reason":"TypeError"}',
		]);
	});

	it("adds the account's id from the request context", () => {
		const output = recordingConsole();
		const logger = new ConsoleLogger(output);

		runWithContext(() => {
			setContextAccountId("0193a1b2-0000-7000-8000-000000000001");
			logger.log({ event: "accounts.sign_out", outcome: "signed-out" });
		});

		expect(output.logs).toStrictEqual([
			'{"event":"accounts.sign_out","outcome":"signed-out","accountId":"0193a1b2-0000-7000-8000-000000000001"}',
		]);
	});
});
