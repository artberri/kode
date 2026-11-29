import { parseLink } from "../parse-link";
import type { ContentEncoding, ContentOf, ContentProblem } from "../qr-content";
import { isEmailAddress } from "./email";
import { escapeText } from "./escape-text";
import { readNumber } from "./phone";

type Contact = ContentOf<"contact">;

/** The checked fields, or what is wrong with them. */
interface CheckedFields {
	readonly problems: readonly ContentProblem[];
	/** `+34600112233`, or empty. */
	readonly phone: string;
	/** Normalised by `parseLink`, or empty. */
	readonly website: string;
}

/** Checks the phone, email and website with the rules of Telefonoa, E-maila and Esteka. */
function checkFields({ country, phone, email, website }: Contact): CheckedFields {
	const problems: ContentProblem[] = [];
	const number = readNumber(country, phone);
	if (number.status === "invalid") {
		problems.push(...number.problems);
	}
	const address = email.trim();
	if (address !== "" && !isEmailAddress(address)) {
		problems.push({ field: "email", reason: "address" });
	}
	const link = parseLink(website);
	if (link.status === "invalid") {
		problems.push({ field: "website", reason: link.reason });
	}
	return {
		problems,
		phone: number.status === "valid" ? number.phone.international : "",
		website: link.status === "valid" ? link.link : "",
	};
}

/** A `NAME:value` line, escaped, or nothing for an empty value. */
function line(name: string, value: string): string[] {
	const trimmed = value.trim();
	return trimmed === "" ? [] : [`${name}:${escapeText(trimmed)}`];
}

/** The work address, as `ADR`'s seven parts: only street, town and postcode are asked for. */
function addressLine({ street, town, postcode }: Contact): string[] {
	const parts = [street, town, postcode].map((part) => escapeText(part.trim()));
	if (parts.every((part) => part === "")) {
		return [];
	}
	const [streetPart = "", townPart = "", postcodePart = ""] = parts;
	return [`ADR;TYPE=WORK:;;${streetPart};${townPart};;${postcodePart};`];
}

/**
 * A person's card, as a vCard 3.0 with CRLF line ends and a line for each filled field: `N`, `FN`,
 * `TEL`, `EMAIL`, `ORG`, `TITLE`, `URL`, `ADR` and `NOTE`. It needs a first name; a wrong phone,
 * email or website is refused even before one is typed, so it can be said at once.
 */
export function encodeContact(contact: Contact): ContentEncoding {
	const checked = checkFields(contact);
	if (checked.problems.length > 0) {
		return { status: "invalid", problems: checked.problems };
	}
	const firstName = contact.firstName.trim();
	if (firstName === "") {
		return { status: "empty" };
	}
	const lastName = contact.lastName.trim();
	const name = lastName === "" ? firstName : `${firstName} ${lastName}`;
	const lines = [
		"BEGIN:VCARD",
		"VERSION:3.0",
		`N:${escapeText(lastName)};${escapeText(firstName)};;;`,
		`FN:${escapeText(name)}`,
		...(checked.phone === "" ? [] : [`TEL;TYPE=CELL:${checked.phone}`]),
		...line("EMAIL", contact.email),
		...line("ORG", contact.organisation),
		...line("TITLE", contact.jobTitle),
		...line("URL", checked.website),
		...addressLine(contact),
		...line("NOTE", contact.note),
		"END:VCARD",
	];
	return {
		status: "valid",
		encoded: { type: "contact", payload: lines.join("\r\n"), name },
	};
}
