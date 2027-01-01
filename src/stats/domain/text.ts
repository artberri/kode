/** The longest a campaign value or a referrer's host is kept, in characters. */
export const LONG_TEXT_MAX = 100;

/** The longest any other text field is kept: a family name, a code, a language tag. */
export const SHORT_TEXT_MAX = 32;

/** The text cut to `max` characters, for visitors write the fields it comes from. */
export function cut(text: string, max: number): string {
	return Array.from(text).slice(0, max).join("");
}
