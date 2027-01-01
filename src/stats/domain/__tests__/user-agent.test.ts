import { describe, expect, it } from "vitest";

import { parseUserAgent } from "../user-agent";

describe("parseUserAgent", () => {
	it.each([
		[
			"Safari on an iPhone",
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
			{ device: "mobile", browser: "Safari", os: "iOS", inApp: "", bot: false },
		],
		[
			"Chrome on Android",
			"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
			{ device: "mobile", browser: "Chrome", os: "Android", inApp: "", bot: false },
		],
		[
			"Chrome on an Android tablet",
			"Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
			{ device: "tablet", browser: "Chrome", os: "Android", inApp: "", bot: false },
		],
		[
			"Safari on an iPad",
			"Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
			{ device: "tablet", browser: "Safari", os: "iOS", inApp: "", bot: false },
		],
		[
			"Firefox on Linux",
			"Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0",
			{ device: "desktop", browser: "Firefox", os: "Linux", inApp: "", bot: false },
		],
		[
			"Edge on Windows",
			"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
			{ device: "desktop", browser: "Edge", os: "Windows", inApp: "", bot: false },
		],
		[
			"Chrome on a Mac",
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
			{ device: "desktop", browser: "Chrome", os: "macOS", inApp: "", bot: false },
		],
		[
			"TikTok's browser",
			"Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6",
			{ device: "mobile", browser: "Chrome", os: "Android", inApp: "tiktok", bot: false },
		],
		[
			"Facebook's browser",
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/450.0]",
			{ device: "mobile", browser: "Other", os: "iOS", inApp: "facebook", bot: false },
		],
	])("reads %s", (_, userAgent, facts) => {
		expect(parseUserAgent(userAgent)).toStrictEqual(facts);
	});

	it.each([
		"WhatsApp/2.24.5.76 A",
		"TelegramBot (like TwitterBot)",
		"Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
		"facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
		"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
		"Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
		"Twitterbot/1.0",
		"LinkedInBot/1.0 (compatible; Mozilla/5.0)",
		"Mozilla/5.0 (compatible; Pinterestbot/1.0; +http://www.pinterest.com/bot.html)",
		"Mozilla/5.0 (Linux; Android 8.0) Snap URL Preview Service; bot; snapchat; https://developers.snap.com/robots",
		"curl/8.4.0",
		"python-requests/2.31.0",
	])("flags %s as a bot", (userAgent) => {
		expect(parseUserAgent(userAgent).bot).toBe(true);
	});

	it("flags a missing or blank user agent as a bot", () => {
		expect(parseUserAgent(null).bot).toBe(true);
		expect(parseUserAgent("  ").bot).toBe(true);
	});
});
