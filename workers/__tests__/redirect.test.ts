import { describe, expect, it } from "vitest";

import worker from "../redirect";

// The redirect Worker on kode.eus/k/* and /q/* (docs/decisions/0006-redirect-worker.md). Until
// short links redirect, it answers 404 to every path, so the routes can be checked in production.

/** The Worker's answer to `method` on `url`. */
function answer(url: string, method = "GET"): Response {
	return worker.fetch(new Request(url, { method }));
}

describe("the redirect Worker", () => {
	it.each(["https://kode.eus/k/abc234", "https://kode.eus/Q/ABC234", "https://kode.eus/k/"])(
		"answers 404 to %s",
		(url) => {
			const response = answer(url);

			expect(response.status).toBe(404);
		},
	);

	it("answers 404 to a HEAD", () => {
		const response = answer("https://kode.eus/k/abc234", "HEAD");

		expect(response.status).toBe(404);
	});

	it("answers 405 to a POST, naming the methods it allows", () => {
		const response = answer("https://kode.eus/k/abc234", "POST");

		expect(response.status).toBe(405);
		expect(response.headers.get("Allow")).toBe("GET, HEAD");
	});
});
