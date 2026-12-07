import type { EmailRequestLog } from "../../application/email-request-log";

/** One request as the log keeps it. */
export interface LoggedRequest {
	readonly addressKey: string;
	readonly requestedAt: Date;
}

/** The requests per address kept in memory, for tests. */
export class InMemoryEmailRequestLog implements EmailRequestLog {
	#requests: LoggedRequest[] = [];

	/** Every request kept, oldest first. */
	get all(): readonly LoggedRequest[] {
		return this.#requests;
	}

	async record(addressKey: string, at: Date): Promise<void> {
		this.#requests = [...this.#requests, { addressKey, requestedAt: at }];
		await Promise.resolve();
	}

	async countSince(addressKey: string, since: Date): Promise<number> {
		return await Promise.resolve(
			this.#requests.filter(
				(request) =>
					request.addressKey === addressKey &&
					request.requestedAt.getTime() > since.getTime(),
			).length,
		);
	}

	async deleteMadeBy(instant: Date): Promise<number> {
		const kept = this.#requests.filter(
			(request) => request.requestedAt.getTime() > instant.getTime(),
		);
		const deleted = this.#requests.length - kept.length;
		this.#requests = kept;
		return await Promise.resolve(deleted);
	}
}
