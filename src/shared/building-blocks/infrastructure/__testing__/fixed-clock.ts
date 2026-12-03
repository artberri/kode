import type { Clock } from "../../application/clock";

/** A clock that stands still until a test moves it. */
export class FixedClock implements Clock {
	#now: number;

	constructor(now: Date) {
		this.#now = now.getTime();
	}

	now(): Date {
		return new Date(this.#now);
	}

	advance(ms: number): void {
		this.#now += ms;
	}
}
