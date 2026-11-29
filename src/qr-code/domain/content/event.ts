import { parseLink } from "../parse-link";
import type { ContentEncoding, ContentOf, ContentProblem } from "../qr-content";

type Event = ContentOf<"event">;

/** A local date and time as `datetime-local` gives it: `YYYY-MM-DDTHH:mm`. */
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/u;

const MINUTE_MS = 60_000;

const DAY_MS = 24 * 60 * MINUTE_MS;

/**
 * A local date and time as a count of milliseconds, read as if it were UTC: no time zone, so no
 * daylight-saving gap or overlap, which is how a floating time behaves. NaN when it isn't one.
 */
function toClock(value: string): number {
	const match = LOCAL_DATE_TIME.exec(value);
	if (match === null) {
		return Number.NaN;
	}
	const [, year, month, day, hours, minutes] = match.map(Number);
	return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hours ?? 0, minutes ?? 0);
}

/** Back to `YYYY-MM-DDTHH:mm`. */
function fromClock(clock: number): string {
	return new Date(clock).toISOString().slice(0, 16);
}

/** `2026-12-12T19:00` as iCalendar's floating `20261212T190000`, with no `Z` and no `TZID`. */
function floatingTime(value: string): string {
	return `${value.slice(0, 10).replaceAll("-", "")}T${value.slice(11, 13)}${value.slice(14, 16)}00`;
}

/** The day of a clock, as iCalendar's `20261212`. */
function dateOf(clock: number): string {
	return new Date(clock).toISOString().slice(0, 10).replaceAll("-", "");
}

/** The start of a clock's day. */
function dayOf(clock: number): number {
	return clock - (clock % DAY_MS);
}

/**
 * A value as the scanner should show it, trimmed. Google Lens and the Mi scanner show iCalendar's
 * escapes as typed (`\,`, `\n`) rather than undoing them, so nothing is escaped; a line break,
 * which would end the line, becomes a space.
 */
function plainText(value: string): string {
	return value.trim().replaceAll(/\s*[\r\n]+\s*/gu, " ");
}

/** A `NAME:value` line, or nothing for an empty value. */
function line(name: string, value: string): string[] {
	const text = plainText(value);
	return text === "" ? [] : [`${name}:${text}`];
}

function timeLines(event: Event, start: number, end: number): string[] {
	if (event.allDay) {
		// The end is exclusive: the day after the last day, or after the start's when there is no end.
		// The Mi scanner shows it as plain text, but its other readings are worse: bare dates take
		// the scan's time, and midnight to midnight isn't all day on Google Lens.
		const lastDay = Number.isNaN(end) ? dayOf(start) : dayOf(end);
		return [
			`DTSTART;VALUE=DATE:${dateOf(start)}`,
			`DTEND;VALUE=DATE:${dateOf(lastDay + DAY_MS)}`,
		];
	}
	return [
		`DTSTART:${floatingTime(event.start)}`,
		...(Number.isNaN(end) ? [] : [`DTEND:${floatingTime(event.end)}`]),
	];
}

function checkFields(event: Event, start: number, end: number) {
	const problems: ContentProblem[] = [];
	const endsBefore = event.allDay ? dayOf(end) < dayOf(start) : end < start;
	if (endsBefore) {
		problems.push({ field: "end", reason: "before-start" });
	}
	const link = parseLink(event.url);
	if (link.status === "invalid") {
		problems.push({ field: "url", reason: link.reason });
	}
	return { problems, url: link.status === "valid" ? link.link : "" };
}

/**
 * An event to add to a calendar, as a bare `VEVENT` with CRLF line ends: `SUMMARY`, `DTSTART`,
 * `DTEND` when it has an end, and `LOCATION`, `DESCRIPTION` and `URL` when filled. Its times are
 * floating, read as the scanning phone's own clock time: the only form Google Lens and the Mi
 * scanner both put at the right hour. An all-day event holds dates, with an exclusive end.
 */
export function encodeEvent(event: Event): ContentEncoding {
	const start = toClock(event.start);
	const end = toClock(event.end);
	const checked = checkFields(event, start, end);
	if (checked.problems.length > 0) {
		return { status: "invalid", problems: checked.problems };
	}
	const title = event.title.trim();
	if (title === "" || Number.isNaN(start)) {
		return { status: "empty" };
	}
	const lines = [
		"BEGIN:VEVENT",
		`SUMMARY:${plainText(title)}`,
		...timeLines(event, start, end),
		...line("LOCATION", event.place),
		...line("DESCRIPTION", event.description),
		...line("URL", checked.url),
		"END:VEVENT",
	];
	return { status: "valid", encoded: { type: "event", payload: lines.join("\r\n"), title } };
}

/** An event's start and end, as `YYYY-MM-DDTHH:mm`, and whether it lasts whole days. */
export interface EventTimes {
	readonly start: string;
	readonly end: string;
	readonly allDay?: boolean;
}

/**
 * Moves the start. A start that passes the end takes the end with it, keeping the event's length,
 * rather than leaving an end before the start to refuse. An all-day event compares days only: its
 * times are hidden, so a start on the end's day doesn't pass it.
 */
export function moveStart(
	{ start, end, allDay = false }: EventTimes,
	nextStart: string,
): Pick<EventTimes, "start" | "end"> {
	const before = toClock(start);
	const after = toClock(nextStart);
	const finish = toClock(end);
	const passes = allDay ? dayOf(after) > dayOf(finish) : after > finish;
	if (Number.isNaN(finish) || Number.isNaN(after) || !passes) {
		return { start: nextStart, end };
	}
	return {
		start: nextStart,
		end: Number.isNaN(before) ? nextStart : fromClock(after + (finish - before)),
	};
}
