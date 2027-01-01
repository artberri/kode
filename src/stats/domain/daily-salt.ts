/** A UTC day as `YYYY-MM-DD`, the name of a daily salt. */
export type UtcDay = string;

/** The random key of one UTC day that turns a visitor into that day's hash. */
export interface DailySalt {
	readonly day: UtcDay;
	readonly value: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The UTC day a moment falls on. */
export function utcDayOf(moment: Date): UtcDay {
	return moment.toISOString().slice(0, 10);
}

/** The day after `day`. */
export function nextDay(day: UtcDay): UtcDay {
	return utcDayOf(new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS));
}

/** When a day's salt expires: the end of its UTC day, as Unix seconds. */
export function saltExpiration(day: UtcDay): number {
	return Date.parse(`${nextDay(day)}T00:00:00Z`) / 1000;
}

/** A new salt value: 256 random bits, in hex. */
export function newSaltValue(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
