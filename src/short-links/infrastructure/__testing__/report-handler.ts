import { BOT_TOKEN_FIELD } from "@/shared/bot-check/bot-token";

import { handleReport } from "../web/report-handler";
import { shortLinkDependencies } from "./dependencies";
import { PASSING_REPORT_BOT_TOKEN } from "./fake-report-bot-check";
import { reportShortLinkUseCase } from "./report-use-case";
import { shortLinkUseCases } from "./use-cases";

// The report handler driven as the form posts to it, over the fakes, for its test.

export const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
export const FROM_SITE = { origin: "https://kode.eus", host: "kode.eus" };

interface Post {
	readonly address?: string;
	readonly reason?: string;
	readonly description?: string;
	readonly botToken?: string;
	readonly origin?: string;
	readonly host?: string;
	/** The IP Cloudflare says the request came from (`CF-Connecting-IP`). */
	readonly ip?: string;
}

function headers(values: Readonly<Record<string, string | undefined>>) {
	return {
		get: (name: string) => values[name.toLowerCase()] ?? null,
	};
}

/** The handler over the fakes, with a link of the account under `gure-denda`. */
export async function reportHandler(now: Date) {
	const dependencies = shortLinkDependencies(now);
	await shortLinkUseCases(dependencies).createShortLink.execute({
		accountId: ACCOUNT_ID,
		destination: "https://example.com/",
		code: "gure-denda",
	});
	const useCase = reportShortLinkUseCase(dependencies);
	/** Posts the form: by default a valid report of the link from the site, passing the bot check. */
	const post = async ({
		address = "kode.eus/k/gure-denda",
		reason = "fraud",
		description = "",
		botToken = PASSING_REPORT_BOT_TOKEN,
		origin = FROM_SITE.origin,
		host = FROM_SITE.host,
		ip = "203.0.113.7",
	}: Post = {}) => {
		const form = new FormData();
		form.set("address", address);
		form.set("reason", reason);
		form.set("description", description);
		form.set(BOT_TOKEN_FIELD, botToken);
		return await handleReport(useCase, form, headers({ origin, host, "cf-connecting-ip": ip }));
	};
	return { ...dependencies, post };
}
