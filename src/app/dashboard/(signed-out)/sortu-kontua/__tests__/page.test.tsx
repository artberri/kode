import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import SignUp from "../page";

vi.mock("@opennextjs/cloudflare", () => ({
	getCloudflareContext: () => ({ env: { TURNSTILE_SITE_KEY: "test-site-key" } }),
}));
vi.mock("../../redirect-signed-in", () => ({ redirectSignedIn: () => Promise.resolve() }));
vi.mock("../../../sign-in-actions", () => ({ requestSignUp: vi.fn<() => void>() }));
// The form has tests of its own; here it would only load Turnstile's script.
vi.mock("@/accounts/infrastructure/ui/request-form", () => ({ RequestForm: () => null }));

describe("the sign-up page", () => {
	it("asks only for an email address, with no username", async () => {
		render(await SignUp());
		expect(
			screen.getByText(
				"Idatzi zure helbide elektronikoa, eta kode bat bidaliko dizugu kontua sortzeko.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText(/erabiltzaile izena/u)).not.toBeInTheDocument();
	});
});
