import { SHORT_TEXT_MAX, cut } from "./text";

export type DeviceType = "mobile" | "tablet" | "desktop";

/** What a user agent tells, as families only: no versions, and never the user agent itself. */
export interface UserAgentFacts {
	readonly device: DeviceType | "";
	readonly browser: string;
	readonly os: string;
	/** The app whose browser the visit came from (`instagram`, `tiktok`…), or empty. */
	readonly inApp: string;
	readonly bot: boolean;
}

/**
 * Crawlers, and the fetchers that build a link's preview when it is shared (WhatsApp, Telegram,
 * Slack…): no person is behind them. The chat apps' own browsers carry the app's name too, so the
 * fetchers go by their exact names (`TelegramBot`, `Slackbot`), and CUBOT is a brand of phones.
 */
const BOTS =
	/(?<!\bcu)bot\b|crawl|spider|slurp|preview|fetcher|facebookexternalhit|whatsapp|slack-imgproxy|skypeuripreview|embedly|curl\/|wget|python-requests|python-urllib|go-http-client|okhttp\/|java\/|libwww|headless|lighthouse|pingdom|uptime|monitor|scrapy|httpclient|axios|node-fetch|postman/iu;

/** The in-app browsers a visit can come from: each is a person, so none of them is a bot. */
const IN_APP: readonly (readonly [RegExp, string])[] = [
	[/instagram/iu, "instagram"],
	[/\bFB_IAB\b|FBAN|FBAV/u, "facebook"],
	[/musical_ly|bytedancewebview|tiktok/iu, "tiktok"],
	[/linkedinapp/iu, "linkedin"],
	[/snapchat/iu, "snapchat"],
	[/\bLine\//u, "line"],
	[/twitter for|twitterandroid/iu, "twitter"],
	[/pinterest/iu, "pinterest"],
	[/telegram/iu, "telegram"],
];

const BROWSERS: readonly (readonly [RegExp, string])[] = [
	[/edg(e|a|ios)?\//iu, "Edge"],
	[/opr\/|opera|opios/iu, "Opera"],
	[/samsungbrowser/iu, "Samsung Internet"],
	[/firefox\/|fxios/iu, "Firefox"],
	[/chrome\/|crios/iu, "Chrome"],
	[/safari\//iu, "Safari"],
];

const OSES: readonly (readonly [RegExp, string])[] = [
	[/iphone|ipad|ipod/iu, "iOS"],
	[/android/iu, "Android"],
	[/windows/iu, "Windows"],
	[/cros/iu, "ChromeOS"],
	[/macintosh|mac os x/iu, "macOS"],
	[/linux|x11/iu, "Linux"],
];

function firstMatch(table: readonly (readonly [RegExp, string])[], text: string): string {
	return table.find(([pattern]) => pattern.test(text))?.[1] ?? "";
}

function deviceOf(userAgent: string): DeviceType {
	if (/ipad|tablet|kindle|silk/iu.test(userAgent)) {
		return "tablet";
	}
	if (/android/iu.test(userAgent)) {
		return /mobile/iu.test(userAgent) ? "mobile" : "tablet";
	}
	return /mobi|iphone|ipod/iu.test(userAgent) ? "mobile" : "desktop";
}

/** The facts of a user agent. A missing or empty one is a bot with nothing else known. */
export function parseUserAgent(userAgent: string | null): UserAgentFacts {
	const text = userAgent?.trim() ?? "";
	if (text === "") {
		return { device: "", browser: "", os: "", inApp: "", bot: true };
	}
	// A crawler can carry an in-app name (Pinterestbot, Snap URL Preview Service): it is no person.
	const bot = BOTS.test(text);
	return {
		device: deviceOf(text),
		browser: cut(firstMatch(BROWSERS, text) || "Other", SHORT_TEXT_MAX),
		os: cut(firstMatch(OSES, text) || "Other", SHORT_TEXT_MAX),
		inApp: bot ? "" : firstMatch(IN_APP, text),
		bot,
	};
}
