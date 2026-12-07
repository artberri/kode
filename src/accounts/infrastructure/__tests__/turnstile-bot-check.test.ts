import { describe, expect, it } from "vitest";

import { SITEVERIFY_URL, TurnstileBotCheck } from "../turnstile-bot-check";

interface Sent {
	readonly url: string;
	readonly method: string | undefined;
	readonly body: Record<string, string>;
}

/** A stand-in for `fetch` that answers siteverify with `answer` and keeps what it was sent. */
function siteverify(answer: () => Response) {
	const sent: Sent[] = [];
	const fetcher = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
		const body = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams();
		sent.push({
			url: input instanceof Request ? input.url : String(input),
			method: init?.method,
			body: Object.fromEntries(body),
		});
		return await Promise.resolve(answer());
	};
	return { sent, fetcher };
}

function json(body: unknown, status = 200): () => Response {
	return () => Response.json(body, { status });
}

describe("TurnstileBotCheck", () => {
	it("posts the secret, the token and the IP to siteverify, and passes what it accepts", async () => {
		const { sent, fetcher } = siteverify(json({ success: true, "error-codes": [] }));
		const check = new TurnstileBotCheck("the-secret", fetcher);

		expect(await check.verify("the-token", "203.0.113.7")).toStrictEqual({ passed: true });

		expect(sent).toStrictEqual([
			{
				url: SITEVERIFY_URL,
				method: "POST",
				body: { secret: "the-secret", response: "the-token", remoteip: "203.0.113.7" },
			},
		]);
	});

	it("leaves the IP out when it isn't known", async () => {
		const { sent, fetcher } = siteverify(json({ success: true, "error-codes": [] }));

		await new TurnstileBotCheck("the-secret", fetcher).verify("the-token");

		expect(sent[0]?.body).toStrictEqual({ secret: "the-secret", response: "the-token" });
	});

	it("fails a token siteverify rejects, with its first error code", async () => {
		const { fetcher } = siteverify(
			json({ success: false, "error-codes": ["timeout-or-duplicate", "bad-request"] }),
		);

		expect(await new TurnstileBotCheck("the-secret", fetcher).verify("used")).toStrictEqual({
			passed: false,
			code: "timeout-or-duplicate",
		});
	});

	it("fails an empty token without asking Cloudflare", async () => {
		const { sent, fetcher } = siteverify(json({ success: true }));

		expect(await new TurnstileBotCheck("the-secret", fetcher).verify("")).toStrictEqual({
			passed: false,
			code: "missing-input-response",
		});
		expect(sent).toStrictEqual([]);
	});

	it.each([
		["an HTTP error", json({ success: true }, 500), "http-500"],
		["an answer that isn't siteverify's", json({ ok: true }), "unexpected-response"],
		["a body that isn't JSON", () => new Response("<html>"), "unexpected-response"],
		[
			"a network error",
			() => {
				throw new TypeError("fetch failed");
			},
			"unreachable",
		],
	])("fails closed on %s", async (_, answer, code) => {
		const { fetcher } = siteverify(answer);

		expect(
			await new TurnstileBotCheck("the-secret", fetcher).verify("the-token"),
		).toStrictEqual({ passed: false, code });
	});
});
