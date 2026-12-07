import type { CookieJar, CookieOptions } from "../web/cookie-jar";

/** One cookie a handler set, with the options it was set with. */
export interface SetCookie {
	readonly name: string;
	readonly value: string;
	readonly options: CookieOptions;
}

/**
 * The browser's cookies as a handler sees them, for tests: it reads what the test gave it, and
 * keeps every cookie the handler sets, in order. A cookie set with `maxAge: 0` is cleared.
 */
export class InMemoryCookieJar implements CookieJar {
	readonly written: SetCookie[] = [];
	readonly #values: Map<string, string>;

	constructor(values: Readonly<Record<string, string>> = {}) {
		this.#values = new Map(Object.entries(values));
	}

	get(name: string): string | undefined {
		return this.#values.get(name);
	}

	set(name: string, value: string, options: CookieOptions): void {
		this.written.push({ name, value, options });
		if (options.maxAge === 0) {
			this.#values.delete(name);
		} else {
			this.#values.set(name, value);
		}
	}
}
