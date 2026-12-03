import { type EmailAddress, parseEmailAddress } from "../domain/email-address";

/** An address read back from the database, where only parsed addresses are written. */
export function storedEmail(value: string): EmailAddress {
	const email = parseEmailAddress(value);
	if (email === undefined) {
		throw new Error("A stored row holds an address that doesn't parse");
	}
	return email;
}
