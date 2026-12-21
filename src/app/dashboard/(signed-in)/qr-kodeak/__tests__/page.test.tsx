import { describe, expect, it } from "vitest";

import { generateMetadata } from "../page";

describe("the QR kodeak page", () => {
	it("is titled for its section, and asks not to be indexed", () => {
		expect(generateMetadata().title).toBe("QR kodeak");
		expect(generateMetadata().robots).toEqual({ index: false });
	});
});
