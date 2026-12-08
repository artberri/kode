import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CodeFormState, Redirect } from "../../web/sign-in-handlers";
import { CodeForm } from "../code-form";

type Action = (
	previous: CodeFormState | Redirect<"signed-in">,
	form: FormData,
) => Promise<CodeFormState | Redirect<"signed-in">>;

const LABEL = "Egiaztapen-kodea";
const HINT = "Sei zifra. Hutsuneekin edo marratxoekin itsatsi dezakezu.";
/** What the sign-in code page gives the form. */
const SIGN_IN = { submitLabel: "Hasi saioa", askAgainHref: "/hasi-saioa", withHint: true } as const;
const ERROR = "Kode horrek ez du balio: oker idatzita dago edo iraungi egin da.";

function answering(status: CodeFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("code");
		return await Promise.resolve({ status, code: typeof value === "string" ? value : "" });
	});
}

describe("CodeForm", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("asks for the six-digit code with the numeric keyboard, offering the emailed one", () => {
		render(<CodeForm action={answering("idle")} {...SIGN_IN} />);

		const field = screen.getByRole("textbox", { name: LABEL });
		expect(field).toHaveAttribute("inputmode", "numeric");
		expect(field).toHaveAttribute("autocomplete", "one-time-code");
		expect(field).toHaveAccessibleDescription(HINT);
	});

	it("posts a code pasted with a space as it was pasted", async () => {
		const user = userEvent.setup();
		const action = answering("idle");
		render(<CodeForm action={action} {...SIGN_IN} />);

		await user.click(screen.getByRole("textbox", { name: LABEL }));
		await user.paste("123 456");
		await user.click(screen.getByRole("button", { name: "Hasi saioa" }));

		expect(action.mock.lastCall?.[1].get("code")).toBe("123 456");
	});

	it("goes to the dashboard with a full page load once signed in, so the app host's routing applies", async () => {
		const user = userEvent.setup();
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		render(
			<CodeForm
				action={vi.fn<Action>(
					async () => await Promise.resolve({ status: "signed-in", redirectTo: "/" }),
				)}
				{...SIGN_IN}
			/>,
		);

		await user.type(screen.getByRole("textbox", { name: LABEL }), "482019");
		await user.click(screen.getByRole("button", { name: "Hasi saioa" }));

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/");
		});
	});

	it("offers a new code when none arrived", () => {
		render(<CodeForm action={answering("idle")} {...SIGN_IN} />);

		expect(screen.getByText("Ez duzu e-mailik jaso?")).toBeVisible();
		expect(screen.getByRole("link", { name: "Eskatu kode berri bat" })).toHaveAttribute(
			"href",
			"/hasi-saioa",
		);
	});

	it("says the code failed, announced and tied to the field, and offers to ask again", async () => {
		const user = userEvent.setup();
		render(<CodeForm action={answering("failed")} {...SIGN_IN} />);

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

	it("posts the fields it is given with the code, and asks again where it is told", async () => {
		const user = userEvent.setup();
		const action = answering("idle");
		render(
			<CodeForm
				action={action}
				submitLabel="Egiaztatu"
				askAgainHref="/ezarpenak"
				nextStep="helbidea"
			/>,
		);

		await user.type(screen.getByRole("textbox", { name: LABEL }), "482019");
		await user.click(screen.getByRole("button", { name: "Egiaztatu" }));

		expect(action.mock.lastCall?.[1].get("ondoren")).toBe("helbidea");
		expect(screen.getByRole("textbox", { name: LABEL })).not.toHaveAccessibleDescription();
		expect(screen.getByRole("link", { name: "Eskatu kode berri bat" })).toHaveAttribute(
			"href",
			"/ezarpenak",
		);
	});

	it("says there were too many attempts and to try later, announced, keeping the code", async () => {
		const user = userEvent.setup();
		render(<CodeForm action={answering("rate-limited")} {...SIGN_IN} />);

		await user.type(screen.getByRole("textbox", { name: LABEL }), "123456");
		await user.click(screen.getByRole("button", { name: "Hasi saioa" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Saiakera gehiegi. Saiatu berriro geroago.",
		);
		expect(screen.getByRole("textbox", { name: LABEL })).toHaveValue("123456");
		expect(screen.getByRole("textbox", { name: LABEL })).toBeValid();
	});
});
