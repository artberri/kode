import { describe, expect, it } from "vitest";

import type { EmailMessage } from "../../../../application/email-sender";
import { emailAddress } from "../../../__testing__/helpers";
import { renderEmail } from "../render-email";

const ORIGIN = "http://app.localhost:3000";
const TO = emailAddress("ane@kode.eus");
const CODE = "482913";
const signUp: EmailMessage = { kind: "sign-up", to: TO, code: CODE };
const signIn: EmailMessage = { kind: "sign-in", to: TO, code: CODE };
const signInExisting: EmailMessage = { kind: "sign-in-existing", to: TO, code: CODE };
const reauthentication: EmailMessage = { kind: "reauthentication", to: TO, code: CODE };
const emailChange: EmailMessage = { kind: "email-change", to: TO, code: CODE };
const withCode: readonly EmailMessage[] = [
	signUp,
	signIn,
	signInExisting,
	reauthentication,
	emailChange,
];
const noAccount: EmailMessage = { kind: "no-account", to: TO, link: "/sortu-kontua" };
const emailChangeTaken: EmailMessage = { kind: "email-change-taken", to: TO };
const goodbye: EmailMessage = { kind: "goodbye", to: TO };
/** The emails that answer something a person asked for, which they can ignore if it wasn't them. */
const answering: readonly EmailMessage[] = [...withCode, noAccount, emailChangeTaken];
const every: readonly EmailMessage[] = [...answering, goodbye];

/** The text a reader sees in the HTML part: no tags, entities decoded, whitespace collapsed. */
function visibleText(html: string): string {
	return html
		.replaceAll(/<(style|title)[^>]*>[\s\S]*?<\/\1>/gu, " ")
		.replaceAll(/<[^>]+>/gu, " ")
		.replaceAll("&amp;", "&")
		.replaceAll(/\s+/gu, " ")
		.trim();
}

/** The hidden preview text inbox lists show under the subject. */
function preheader(html: string): string {
	const match = /<div[^>]*data-preheader[^>]*>([^<]*)<\/div>/u.exec(html);
	if (match?.[1] === undefined) {
		throw new Error("The email has no preheader");
	}
	return match[1];
}

describe("renderEmail", () => {
	it.each([
		{ message: signUp, subject: "Sortu zure KODE kontua" },
		{ message: signIn, subject: "Hasi saioa KODE webgunean" },
		{ message: signInExisting, subject: "Hasi saioa KODE webgunean" },
		{ message: reauthentication, subject: "Egiaztatu aldaketa KODE webgunean" },
		{
			message: emailChange,
			subject: "Egiaztatu zure helbide elektroniko berria KODE webgunean",
		},
		{ message: emailChangeTaken, subject: "Helbide elektroniko honek badu KODE kontu bat" },
		{ message: goodbye, subject: "Zure KODE kontua ezabatu da" },
		{
			message: noAccount,
			subject: "Ez dago konturik helbide elektroniko honekin KODE webgunean",
		},
	])("gives a $message.kind email its subject", ({ message, subject }) => {
		expect(renderEmail(message, ORIGIN).subject).toBe(subject);
	});

	it.each(withCode)(
		"puts the $kind email's code in the body only, never the subject or preview",
		(message) => {
			const email = renderEmail(message, ORIGIN);

			expect(email.text).toContain(CODE);
			expect(visibleText(email.html)).toContain(CODE);
			expect(email.subject).not.toContain(CODE);
			expect(preheader(email.html)).not.toContain(CODE);
		},
	);

	it.each(withCode)("gives the $kind email no button and no link", (message) => {
		const email = renderEmail(message, ORIGIN);

		expect(email.html).not.toMatch(/<a\b|href=/u);
		expect(email.text).not.toContain(ORIGIN);
		expect(visibleText(email.html)).not.toContain(ORIGIN);
	});

	it.each([
		{
			message: signUp,
			intro: "Idatzi egiaztapen-kode hau kontua sortzeko eskatu duzun nabigatzailean",
		},
		{
			message: signIn,
			intro: "Idatzi egiaztapen-kode hau saioa hasteko eskatu duzun nabigatzailean",
		},
		{
			message: signInExisting,
			intro: "Idatzi egiaztapen-kode hau saioa hasteko eskatu duzun nabigatzailean",
		},
		{
			message: reauthentication,
			intro: "KODE.eus webgunean eskatu duzun aldaketa egiteko egiaztapen-kode hau idatzi beharko duzu.",
		},
		{
			message: emailChange,
			intro: "Idatzi egiaztapen-kode hau aldaketa eskatu duzun nabigatzailean",
		},
	])(
		"tells the $message.kind email's reader to type the code in the browser that asked",
		({ message, intro }) => {
			const email = renderEmail(message, ORIGIN);

			expect(email.text).toContain(`${intro}\n${CODE}`);
			expect(visibleText(email.html)).toContain(intro);
		},
	);

	it("opens a reauthentication email with the code at once, after the greeting", () => {
		const email = renderEmail(reauthentication, ORIGIN);

		expect(email.text).toContain(
			`Kaixo lagun!\n\nKODE.eus webgunean eskatu duzun aldaketa egiteko egiaztapen-kode hau idatzi beharko duzu.\n${CODE}`,
		);
		expect(preheader(email.html)).toBe(
			"KODE.eus webgunean eskatu duzun aldaketa egiteko egiaztapen-kode hau idatzi beharko duzu.",
		);
	});

	it("tells a new address that has an account so, with no code and no link", () => {
		const email = renderEmail(emailChangeTaken, ORIGIN);
		const opening =
			"Norbaitek KODE kontu bat helbide elektroniko honetara aldatzeko eskatu du, baina helbide honek badu beste KODE kontu bat.";

		expect(email.text).toContain(`Kaixo lagun!\n\n${opening}`);
		expect(preheader(email.html)).toBe(opening);
		expect(email.text).not.toContain("egiaztapen-kode");
		expect(email.html).not.toMatch(/<a\b|href=/u);
		expect(email.text).not.toContain(ORIGIN);
	});

	it("says goodbye to a deleted account's address, with no code, no link and nothing to ignore", () => {
		const email = renderEmail(goodbye, ORIGIN);
		const opening =
			"Zure KODE kontua eta haren datu guztiak ezabatu ditugu, eskatu duzun bezala.";

		expect(email.text).toContain(`Kaixo lagun!\n\n${opening}`);
		expect(preheader(email.html)).toBe(opening);
		expect(email.text).not.toContain("egiaztapen-kode");
		expect(email.text).not.toContain("ez egin kasurik");
		expect(visibleText(email.html)).not.toContain("ez egin kasurik");
		expect(email.html).not.toMatch(/<a\b|href=/u);
	});

	it("links a no-account email to the sign-up page, with no code", () => {
		const email = renderEmail(noAccount, ORIGIN);

		expect(email.html).toContain(`href="${ORIGIN}/sortu-kontua"`);
		expect(email.text).toContain(`${ORIGIN}/sortu-kontua`);
		expect(email.text).not.toContain("egiaztapen-kode");
		expect(email.text).toContain("Zu izan bazara, kontu bat sortu dezakezu botoia sakatzen.");
	});

	it.each(answering)(
		"ends the $kind email, in both parts, with the line to ignore it",
		(message) => {
			const email = renderEmail(message, ORIGIN);
			const ignore = "Mezu hau eskatu ez baduzu, ez egin kasurik.";

			expect(email.text).toContain(ignore);
			expect(visibleText(email.html)).toContain(ignore);
		},
	);

	it.each(every)("keeps the $kind email free of images, remote styles and scripts", (message) => {
		const { html } = renderEmail(message, ORIGIN);

		expect(html).not.toMatch(/<img|<script|<link|<iframe|url\(|src=/iu);
		// The only address any email links to is the sign-up page, which only the no-account one has.
		const hrefs = [...html.matchAll(/href="([^"]*)"/gu)].map(([, href]) => href);
		expect(hrefs.filter((href) => href !== `${ORIGIN}/sortu-kontua`)).toEqual([]);
	});

	it.each(every)("previews the $kind email with its opening line", (message) => {
		const email = renderEmail(message, ORIGIN);

		expect(email.text).toContain(preheader(email.html));
	});

	it("escapes the link where it lands in the HTML", () => {
		const email = renderEmail({ ...noAccount, link: "/sortu-kontua?a=1&b=2" }, ORIGIN);

		expect(email.html).toContain(`href="${ORIGIN}/sortu-kontua?a=1&amp;b=2"`);
		expect(email.text).toContain(`${ORIGIN}/sortu-kontua?a=1&b=2`);
	});

	it.each(["https://evil.example/hasi-saioa", "//evil.example/hasi-saioa", "hasi-saioa"])(
		"refuses a link that isn't a path on the app origin: %s",
		(link) => {
			expect(() => renderEmail({ ...noAccount, link }, ORIGIN)).toThrow(/path/u);
		},
	);
});
