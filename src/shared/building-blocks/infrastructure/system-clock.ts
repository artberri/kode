import type { Clock } from "../application/clock";

/** The time of the machine the code runs on. */
export class SystemClock implements Clock {
	now(): Date {
		return new Date();
	}
}
