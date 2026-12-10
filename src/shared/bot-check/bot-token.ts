/** The form field the bot check's token posts in, named as Turnstile names its own. */
export const BOT_TOKEN_FIELD = "cf-turnstile-response";

/**
 * The token the bot check's latest challenge gave, which the form posts. The challenge may still
 * be running when someone posts, so the form waits for it, but not forever: with no token, the
 * server answers that the bot check failed and asks to try again.
 */
export class BotToken {
	#value = "";
	#waiting: ((token: string) => void)[] = [];

	/** The challenge passed with `token`. */
	set(token: string): void {
		this.#value = token;
		const waiting = this.#waiting;
		this.#waiting = [];
		for (const resolve of waiting) resolve(token);
	}

	/** The token is spent, expired or gone: the next post waits for a new one. */
	clear(): void {
		this.#value = "";
	}

	/** Puts the token in `form` under Turnstile's field name, once there is one, or `""` after `timeoutMs`. */
	async addTo(form: FormData, timeoutMs: number): Promise<void> {
		form.set(BOT_TOKEN_FIELD, await this.wait(timeoutMs));
	}

	/** The token, once there is one, or `""` after `timeoutMs`. */
	async wait(timeoutMs: number): Promise<string> {
		if (this.#value !== "") {
			return this.#value;
		}
		return await new Promise<string>((resolve) => {
			const timer = setTimeout(() => {
				this.#waiting = this.#waiting.filter((waiting) => waiting !== settle);
				resolve("");
			}, timeoutMs);
			const settle = (token: string) => {
				clearTimeout(timer);
				resolve(token);
			};
			this.#waiting.push(settle);
		});
	}
}
