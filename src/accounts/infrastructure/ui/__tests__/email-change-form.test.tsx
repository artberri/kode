import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
	EmailChangeAnswer as Answer,
	EmailChangeFormState,
} from "../../web/settings-handlers";
import { EmailChangeForm } from "../email-change-form";

type Action = (previous: Answer, form: FormData) => Promise<Answer>;

const LABEL = "Helbide elektroniko berria";
const SUBMIT = "Bidali kodea";

function answering(status: EmailChangeFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("email");
		return await Promise.resolve({ status, email: typeof value === "string" ? value : "" });
	});
}

async function post(action: Action, email = "ane.berria@kode.eus") {
	const user = userEvent.setup();
	render(<EmailChangeForm action={action} />);
	await user.type(screen.getByRole("textbox", { name: LABEL }), email);
	await user.click(screen.getByRole("button", { name: SUBMIT }));
}

describe("EmailChangeForm", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("asks for the new address with the email keyboard, and posts it", async () => {
		const action = answering("idle");
		await post(action);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAttribute("type", "email");
		expect(field).toHaveAttribute("autocomplete", "email");
		expect(action.mock.lastCall?.[1].get("email")).toBe("ane.berria@kode.eus");
	});

	it("says an address isn't valid, tied to the field, keeping what was typed", async () => {
		await post(answering("invalid-email"), "ane@kode");

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toBeInvalid();
		expect(field).toHaveAccessibleDescription(
			"Helbide hori ez da baliozkoa. Adibidez: izena@adibidea.eus",
		);
		expect(field).toHaveValue("ane@kode");
	});

	it("says the address is already the account's", async () => {
		await post(answering("same-email"), "ane@kode.eus");

		expect(screen.getByRole("textbox", { name: LABEL })).toHaveAccessibleDescription(
			"Hori da dagoeneko zure helbide elektronikoa.",
		);
	});

	it.each([
		["reauthentication-needed", "Egiaztapena iraungi egin da. Hasi berriro ezarpenetatik."],
		["send-failed", "Ezin izan dugu mezua bidali. Saiatu berriro minutu batzuk barru."],
		["rate-limited", "Saiakera gehiegi. Saiatu berriro geroago."],
	] as const)("announces %s", async (status, text) => {
		await post(answering(status));

		expect(await screen.findByRole("alert")).toHaveTextContent(text);
	});

	it("goes to the code page with a full page load once the code is sent", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		await post(
			vi.fn<Action>(
				async () =>
					await Promise.resolve({
						status: "sent",
						redirectTo: "/ezarpenak/helbidea/kodea",
					}),
			),
		);

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/ezarpenak/helbidea/kodea");
		});
	});
});
