/** What vCard and iCalendar text values escape: a backslash, a comma or a semicolon. */
const SPECIAL = /[\\,;]/gu;

const LINE_BREAK = /\r\n|\r|\n/gu;

/**
 * A text value as RFC 2426 (vCard 3.0) and RFC 5545 (iCalendar) write it: `\`, `,` and `;` behind a
 * backslash, and each line break as `\n`. Colons stay: only the first one on a line splits it.
 */
export function escapeText(value: string): string {
	return value
		.replaceAll(SPECIAL, (special) => `\\${special}`)
		.replaceAll(LINE_BREAK, String.raw`\n`);
}
