import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
	DeleteAccountAnswer as Answer,
	DeleteAccountFormState,
} from "../../web/settings-handlers";
import { DeleteAccountForm } from "../delete-account-form";

type Action = (previous: Answer, form: FormData) => Promise<Answer>;

const LABEL = "Ezabaketa baieztatzeko, idatzi zure helbide elektronikoa";
const SUBMIT = "Kontua betiko ezabatu";

function answering(status: DeleteAccountFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("email");
		return await Promise.resolve({ status, email: typeof value === "string" ? value : "" });
	});
}

async function post(action: Action, email = "ane@kode.eus") {
	const user = userEvent.setup();
	render(<DeleteAccountForm action={action} />);
	await user.type(screen.getByRole("textbox", { name: LABEL }), email);
	await user.click(screen.getByRole("button", { name: SUBMIT }));
}

describe("DeleteAccountForm", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("asks for the account's address to confirm, and posts it", async () => {
		const action = answering("idle");
		await post(action);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAttribute("type", "email");
		expect(action.mock.lastCall?.[1].get("email")).toBe("ane@kode.eus");
	});

	it("says the address isn't the account's, tied to the field, keeping what was typed", async () => {
		await post(answering("wrong-email"), "jon@kode.eus");

		const field = await screen.findByRole("textbox", { name: LABEL });
		await vi.waitFor(() => {
			expect(field).toBeInvalid();
		});
		expect(field).toHaveAccessibleDescription("Hori ez da kontu honen helbide elektronikoa.");
		expect(field).toHaveValue("jon@kode.eus");
	});

	it("announces that the check expired", async () => {
		await post(answering("reauthentication-needed"));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Egiaztapena iraungi egin da. Hasi berriro ezarpenetatik.",
		);
	});

	it("goes to the site with a full page load once the account is deleted", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		await post(
			vi.fn<Action>(
				async () =>
					await Promise.resolve({ status: "deleted", redirectTo: "https://kode.eus/" }),
			),
		);

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("https://kode.eus/");
		});
	});
});
