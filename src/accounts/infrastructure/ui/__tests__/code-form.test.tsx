import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { CodeFormState } from "../../web/sign-in-handlers";
import { CodeForm } from "../code-form";

type Action = (previous: CodeFormState, form: FormData) => Promise<CodeFormState>;

const LABEL = "Egiaztapen-kodea";
const HINT = "Sei zifra. Hutsuneekin edo marratxoekin itsatsi dezakezu.";
const ERROR = "Kode horrek ez du balio: oker idatzita dago edo iraungi egin da.";

function answering(status: CodeFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("code");
		return await Promise.resolve({ status, code: typeof value === "string" ? value : "" });
	});
}

describe("CodeForm", () => {
	it("asks for the six-digit code with the numeric keyboard, offering the emailed one", () => {
		render(<CodeForm action={answering("idle")} />);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAttribute("inputmode", "numeric");
		expect(field).toHaveAttribute("autocomplete", "one-time-code");
		expect(field).toHaveAccessibleDescription(HINT);
	});

	it("posts a code pasted with a space as it was pasted", async () => {
		const user = userEvent.setup();
		const action = answering("idle");
		render(<CodeForm action={action} />);

		await user.click(screen.getByRole("textbox", { name: LABEL }));
		await user.paste("123 456");
		await user.click(screen.getByRole("button", { name: "Hasi saioa" }));

		expect(action.mock.lastCall?.[1].get("code")).toBe("123 456");
	});

	it("offers a new code when none arrived", () => {
		render(<CodeForm action={answering("idle")} />);

		expect(screen.getByText("Ez da mezurik iritsi?")).toBeVisible();
		expect(screen.getByRole("link", { name: "Eskatu kode berri bat" })).toHaveAttribute(
			"href",
			"/hasi-saioa",
		);
	});

	it("says the code failed, announced and tied to the field, and offers to ask again", async () => {
		const user = userEvent.setup();
		render(<CodeForm action={answering("failed")} />);

		await user.type(screen.getByRole("textbox", { name: LABEL }), "482019");
		await user.click(screen.getByRole("button", { name: "Hasi saioa" }));

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(await screen.findByRole("alert")).toHaveTextContent(ERROR);
		expect(field).toHaveAccessibleDescription(ERROR);
		expect(field).toBeInvalid();
		expect(field).toHaveValue("482019");
		expect(screen.getByRole("link", { name: "Eskatu kode berri bat" })).toHaveAttribute(
			"href",
			"/hasi-saioa",
		);
	});
});
