import { describe, expect, it } from "vitest";

import { InMemoryCookieJar } from "../../__testing__/in-memory-cookie-jar";
import { CHALLENGE_COOKIE } from "../cookie-jar";
import { codePageRedirect } from "../sign-in-handlers";

describe("codePageRedirect", () => {
	it("sends a browser with no challenge cookie to the sign-in page", () => {
		expect(codePageRedirect(new InMemoryCookieJar())).toBe("/hasi-saioa");
	});

	it("shows the page to a browser that asked for a code", () => {
		const cookies = new InMemoryCookieJar({
			[CHALLENGE_COOKIE]: "0193a1b2-0000-7000-8000-000000000001",
		});

		expect(codePageRedirect(cookies)).toBeUndefined();
	});
});
