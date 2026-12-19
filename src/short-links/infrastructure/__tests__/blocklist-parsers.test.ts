import { describe, expect, it } from "vitest";

import { domainEntry, urlEntry } from "../__testing__/fake-blocklist-feeds";
import { parseDomainList, parseUrlList } from "../blocklist-parsers";

// Each sample is cut from the real file of the feed named above it, on 2026-12-19.

const CERT_PL = `0-ilxrc-w285.p9bckp.sbs
0047cd6732994817bd3fe4e681358802.s3.eu-north-1.amazonaws.com
009090334mn.vercel.app
`;

const SHADOW_WHISPERER = `#
#    File: Scam
#    Info: Fake freight, gift cards, products, support, pet sales, news, etc  *Not directly malware
# Domains: 6,188
#     RAW: https://raw.githubusercontent.com/ShadowWhisperer/BlockLists/master/Lists/Scam
#

0xf.org
1001-amulette.de
`;

const PHISHUNT = `https://linkedin-automation.pages.dev
http://oz-karadeniz.com.tr/create/adobenstaller.html
https://onedrive-microsoft.1lets3.com/?rid=SVSWeZn
https://trezor---hardwar-wallet.pages.dev/favicon.ico/
https://Support-Wallet.vercel.app/ledger%20form/verify.html/
`;

describe("parseDomainList", () => {
	it("reads one domain a line", () => {
		expect(parseDomainList(CERT_PL)).toStrictEqual([
			domainEntry("0-ilxrc-w285.p9bckp.sbs"),
			domainEntry("0047cd6732994817bd3fe4e681358802.s3.eu-north-1.amazonaws.com"),
			domainEntry("009090334mn.vercel.app"),
		]);
	});

	it("skips comments and blank lines", () => {
		expect(parseDomainList(SHADOW_WHISPERER)).toStrictEqual([
			domainEntry("0xf.org"),
			domainEntry("1001-amulette.de"),
		]);
	});

	it("lowercases, trims and drops a repeated domain", () => {
		expect(parseDomainList("  Evil.Example  \r\nevil.example\n")).toStrictEqual([
			domainEntry("evil.example"),
		]);
	});

	it("reads the hosts format, a blocking address before the domain", () => {
		expect(parseDomainList("0.0.0.0 evil.example\n127.0.0.1\tother.example\n")).toStrictEqual([
			domainEntry("evil.example"),
			domainEntry("other.example"),
		]);
	});

	it("ignores a stray unreadable line among many", () => {
		const lines = Array.from({ length: 20 }, (_, index) => `d${index}.example`);

		expect(parseDomainList([...lines, "<html>"].join("\n"))).toHaveLength(20);
	});

	it("can't read a page that isn't a list", () => {
		expect(
			parseDomainList("<html><body>Rate limited</body></html>\n<p>Try later</p>"),
		).toBeUndefined();
	});

	it("can't read an empty file or one of comments only", () => {
		expect(parseDomainList("")).toBeUndefined();
		expect(parseDomainList("# nothing here\n")).toBeUndefined();
	});
});

describe("parseUrlList", () => {
	it("lists a bare host as a domain, and a path as a URL", () => {
		expect(parseUrlList(PHISHUNT)).toStrictEqual([
			domainEntry("linkedin-automation.pages.dev"),
			urlEntry("oz-karadeniz.com.tr", "/create/adobenstaller.html"),
			domainEntry("onedrive-microsoft.1lets3.com"),
			urlEntry("trezor---hardwar-wallet.pages.dev", "/favicon.ico"),
			urlEntry("support-wallet.vercel.app", "/ledger%20form/verify.html"),
		]);
	});

	it("drops the query and the fragment, and a repeated entry", () => {
		expect(parseUrlList("https://a.example/x?y=1#z\nhttp://a.example/x/\n")).toStrictEqual([
			urlEntry("a.example", "/x"),
		]);
	});

	it("can't read a file with no URL in it", () => {
		expect(parseUrlList("<html>Service unavailable</html>")).toBeUndefined();
		expect(parseUrlList("")).toBeUndefined();
	});
});
