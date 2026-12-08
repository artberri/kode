import { TERMS_FIELD } from "../web/form-fields";
import { handleCode, handleRequest } from "../web/sign-in-handlers";
import { signInDependencies } from "./dependencies";
import { PASSING_BOT_TOKEN } from "./fake-bot-check";
import { codeOf, onlyMessage } from "./helpers";
import { InMemoryCookieJar } from "./in-memory-cookie-jar";
import { signInUseCases } from "./use-cases";

// The sign-in handlers driven as the forms post to them, over the fakes, for their tests.

export const ADDRESS = "ane@kode.eus";
export const APP_HOST = "app.kode.eus";
export const FROM_APP = { origin: "https://app.kode.eus", host: APP_HOST };

/** Where a post came from: its `Origin` and `Host` headers, when it has them. */
interface From {
	readonly origin?: string;
	readonly host?: string;
	/** The IP Cloudflare says the request came from (`CF-Connecting-IP`). */
	readonly ip?: string;
}

interface Browser {
	readonly cookies?: InMemoryCookieJar;
	readonly from?: From;
	/** The token the form's bot challenge posted. */
	readonly botToken?: string;
	/** Whether the sign-up form's terms box was ticked: it is by default. */
	readonly termsAccepted?: boolean;
}

function headers({ origin, host, ip }: From) {
	const values = new Map<string, string>();
	if (origin !== undefined) values.set("origin", origin);
	if (host !== undefined) values.set("host", host);
	if (ip !== undefined) values.set("cf-connecting-ip", ip);
	return { get: (name: string) => values.get(name.toLowerCase()) ?? null };
}

function form(fields: Readonly<Record<string, string>>): FormData {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
}

/** The fakes, and the handlers as a browser posts to them, with the clock at `now`. */
export function signInHandlers(now: Date) {
	const dependencies = signInDependencies(now);
	const useCases = signInUseCases(dependencies);
	const request = async (
		kind: "sign-up" | "sign-in",
		email: string,
		{
			cookies = new InMemoryCookieJar(),
			from = FROM_APP,
			botToken = PASSING_BOT_TOKEN,
			termsAccepted = true,
		}: Browser = {},
	) => ({
		cookies,
		result: await handleRequest(
			kind === "sign-up" ? useCases.requestSignUp : useCases.requestSignIn,
			form({
				email,
				"cf-turnstile-response": botToken,
				// A ticked checkbox posts "on"; an unticked one posts nothing.
				...(termsAccepted ? { [TERMS_FIELD]: "on" } : {}),
			}),
			{ cookies, headers: headers(from), appHost: APP_HOST },
		),
	});
	const typeCode = async (
		code: string,
		{ cookies = new InMemoryCookieJar(), from = FROM_APP }: Browser = {},
	) => ({
		cookies,
		result: await handleCode(useCases.completeChallengeByCode, form({ code }), {
			cookies,
			headers: headers(from),
			appHost: APP_HOST,
		}),
	});
	/** Asks in a browser, a new one by default, and gives back its cookies and the emailed code. */
	const ask = async (
		kind: "sign-up" | "sign-in" = "sign-up",
		{ email = ADDRESS, cookies = new InMemoryCookieJar() } = {},
	) => {
		dependencies.sender.sent.length = 0;
		await request(kind, email, { cookies });
		return { cookies, code: codeOf(onlyMessage(dependencies.sender)) };
	};
	return { ...dependencies, request, typeCode, ask };
}
