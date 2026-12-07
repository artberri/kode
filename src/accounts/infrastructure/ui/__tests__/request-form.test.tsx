import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Redirect, RequestFormState } from "../../web/sign-in-handlers";
import { RequestForm } from "../request-form";

type Action = (
	previous: RequestFormState | Redirect<"sent">,
	form: FormData,
) => Promise<RequestFormState | Redirect<"sent">>;

/** An action that answers `status` with whatever address was posted. */
function answering(status: RequestFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("email");
		return await Promise.resolve({ status, email: typeof value === "string" ? value : "" });
	});
}

async function submit(email: string, kind: "sign-up" | "sign-in", action: Action) {
	const user = userEvent.setup();
	render(<RequestForm kind={kind} action={action} />);
	await user.type(screen.getByRole("textbox", { name: "Helbide elektronikoa" }), email);
	await user.click(
		screen.getByRole("button", { name: kind === "sign-up" ? "Sortu kontua" : "Hasi saioa" }),
	);
}

describe("RequestForm", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("asks for an email address, which phones and password managers recognise", () => {
		render(<RequestForm kind="sign-up" action={answering("idle")} />);

		const field = screen.getByRole("textbox", { name: "Helbide elektronikoa" });
		expect(field).toHaveAttribute("type", "email");
		expect(field).toHaveAttribute("autocomplete", "email");
		expect(field).toHaveAttribute("placeholder", "izena@adibidea.eus");
	});

	it.each([
		["sign-up", "Sortu kontua"],
		["sign-in", "Hasi saioa"],
	] as const)("%s: posts the address with the %s button", async (kind, button) => {
		const user = userEvent.setup();
		const action = answering("idle");
		render(<RequestForm kind={kind} action={action} />);

		await user.type(
			screen.getByRole("textbox", { name: "Helbide elektronikoa" }),
			"ane@kode.eus",
		);
		await user.click(screen.getByRole("button", { name: button }));

		expect(action.mock.lastCall?.[1].get("email")).toBe("ane@kode.eus");
	});

	it.each(["ane@kode", "ane@kodé.eus"])(
		"says %s is not a valid address, in Basque, announced and tied to the field",
		async (email) => {
			await submit(email, "sign-up", answering("invalid-email"));

			const field = screen.getByRole("textbox", { name: "Helbide elektronikoa" });
			const error = "Helbide hori ez da baliozkoa. Adibidez: izena@adibidea.eus";
			expect(await screen.findByRole("alert")).toHaveTextContent(error);
			expect(field).toHaveAccessibleDescription(error);
			expect(field).toBeInvalid();
			expect(field).toHaveValue(email);
		},
	);

	it("says the email couldn't be sent and asks to try later, announced", async () => {
		await submit("ane@kode.eus", "sign-in", answering("send-failed"));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Ezin izan dugu mezua bidali. Saiatu berriro minutu batzuk barru.",
		);
		expect(screen.getByRole("textbox", { name: "Helbide elektronikoa" })).toBeValid();
	});

	it("goes to the page the action names with a full page load, so the app host's routing applies", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		const action = vi.fn<Action>(
			async () => await Promise.resolve({ status: "sent", redirectTo: "/hasi-saioa/kodea" }),
		);

		await submit("ane@kode.eus", "sign-up", action);

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/hasi-saioa/kodea");
		});
	});

	it("leaves the browser's own validation to the server's Basque messages", () => {
		render(<RequestForm kind="sign-in" action={answering("idle")} />);

		expect(screen.getByRole("button", { name: "Hasi saioa" }).closest("form")).toHaveAttribute(
			"novalidate",
		);
	});
});
