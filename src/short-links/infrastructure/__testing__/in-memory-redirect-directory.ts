import type { RedirectDirectory, RedirectEntry } from "../../application/redirect-directory";
import type { ShortLinkCode } from "../../domain/short-link-code";

/** Redirect entries kept in memory by code, for tests, which can make the next write fail. */
export class InMemoryRedirectDirectory implements RedirectDirectory {
	readonly entries = new Map<string, RedirectEntry>();
	#failNext = false;

	/** Makes the next `put` or `remove` throw, as KV does when it is unavailable. */
	failNextWrite(): void {
		this.#failNext = true;
	}

	async get(code: ShortLinkCode): Promise<RedirectEntry | undefined> {
		return await Promise.resolve(this.entries.get(code));
	}

	async put(code: ShortLinkCode, entry: RedirectEntry): Promise<void> {
		this.#failIfAsked();
		this.entries.set(code, entry);
		await Promise.resolve();
	}

	async remove(code: ShortLinkCode): Promise<void> {
		this.#failIfAsked();
		this.entries.delete(code);
		await Promise.resolve();
	}

	#failIfAsked(): void {
		if (this.#failNext) {
			this.#failNext = false;
			throw new Error("The redirect directory is unavailable");
		}
	}
}
