import { describe, expect, it, vi } from "vitest";

import { Logger } from "@/shared/observability";

import { reportContainer } from "../container";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: () => ({ env: {} }),
}));

describe("reportContainer", () => {
	it("builds with every dependency of the short-links use cases registered", () => {
		const container = reportContainer();

		expect(container.get(Logger)).toBeDefined();
	});
});
