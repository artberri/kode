/** An email address, trimmed, lowercased and checked by `parseEmailAddress`. */
export type EmailAddress = string & { readonly brand: unique symbol };

/** RFC 5321 limits a path to 256 characters, so an address to 254. */
const MAX_LENGTH = 254;

/** The characters an address may hold before its `@`: RFC 5322's atext and the dot. */
const LOCAL_PART = /^[\w!#$%&'*+/=?^`{|}~.-]+$/u;

/** A domain in ASCII, as an internationalised one arrives in punycode (`xn--…`). */
const DOMAIN_LABEL = /^[a-z\d-]+$/u;

/**
 * Normalises what someone typed as an email address, or gives `undefined` when it isn't one. Only
 * ASCII is taken: an address with any other character can't be trusted to reach anyone, and a
 * look-alike letter could stand in for another person's address.
 */
export function parseEmailAddress(input: string): EmailAddress | undefined {
	const address = input.trim().toLowerCase();
	if (address.length > MAX_LENGTH) {
		return undefined;
	}
	const parts = address.split("@");
	if (parts.length !== 2) {
		return undefined;
	}
	const [local = "", domain = ""] = parts;
	const labels = domain.split(".");
	const valid =
		LOCAL_PART.test(local) &&
		labels.length >= 2 &&
		labels.every((label) => DOMAIN_LABEL.test(label));
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the brand marks what passed the checks above
	return valid ? (address as EmailAddress) : undefined;
}
