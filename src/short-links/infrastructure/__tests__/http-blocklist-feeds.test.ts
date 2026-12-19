import { describe, expect, it, vi } from "vitest";

import { domainEntry, urlEntry } from "../__testing__/fake-blocklist-feeds";
import { HttpBlocklistFeeds } from "../http-blocklist-feeds";

/** A `fetch` that answers `response` for any address. */
function answering(response: Response | Error) {
	return vi.fn<typeof fetch>(async () => {
		if (response instanceof Error) {
			throw response;
		}
		return await Promise.resolve(response);
	});
}

describe("HttpBlocklistFeeds", () => {
	it("downloads a feed from its own address and reads it with its own format", async () => {
		const fetcher = answering(new Response("evil.example\n"));

		const result = await new HttpBlocklistFeeds(fetcher).download("cert-pl");

		expect(result).toStrictEqual({
			status: "downloaded",
			entries: [domainEntry("evil.example")],
		});
		expect(fetcher.mock.calls[0]?.[0]).toBe("https://hole.cert.pl/domains/v2/domains.txt");
	});

	it("reads phishunt's feed as URLs", async () => {
		const fetcher = answering(new Response("https://a.example/login\n"));

		const result = await new HttpBlocklistFeeds(fetcher).download("phishunt");

		expect(result).toStrictEqual({
			status: "downloaded",
			entries: [urlEntry("a.example", "/login")],
		});
	});

	it("sends nothing but the request for the file", async () => {
		const fetcher = answering(new Response("evil.example\n"));

		await new HttpBlocklistFeeds(fetcher).download("shadowwhisperer-scam");

		const anySignal: unknown = expect.any(AbortSignal);
		expect(fetcher).toHaveBeenCalledWith(expect.any(String), { signal: anySignal });
	});

	it.each([
		["an error status", new Response("down", { status: 503 })],
		["a network failure", new Error("network")],
		["a page it can't read", new Response("<html>Rate limited</html>")],
	])("answers unavailable for %s", async (_name, response) => {
		const result = await new HttpBlocklistFeeds(answering(response)).download("cert-pl");

		expect(result).toStrictEqual({ status: "unavailable" });
	});
});
