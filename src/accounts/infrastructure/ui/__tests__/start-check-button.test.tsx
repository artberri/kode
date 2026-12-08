import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { StartCheckAnswer as Answer } from "../../web/settings-handlers";
import { StartCheckButton } from "../start-check-button";

type Action = (previous: Answer, form: FormData) => Promise<Answer>;

function answering(answer: Answer) {
	return vi.fn<Action>(async () => await Promise.resolve(answer));
}

describe("StartCheckButton", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("posts when pressed, and follows the answer with a full page load", async () => {
		const user = userEvent.setup();
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		const action = answering({
			status: "code-sent",
			redirectTo: "/ezarpenak/kodea?ondoren=helbidea",
		});
		render(<StartCheckButton action={action}>Aldatu</StartCheckButton>);

		await user.click(screen.getByRole("button", { name: "Aldatu" }));

		expect(action).toHaveBeenCalledOnce();
		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/ezarpenak/kodea?ondoren=helbidea");
		});
	});

	it.each([
		["send-failed", "Ezin izan dugu mezua bidali. Saiatu berriro minutu batzuk barru."],
		["rate-limited", "Saiakera gehiegi. Saiatu berriro geroago."],
	] as const)("announces %s", async (status, text) => {
		const user = userEvent.setup();
		render(<StartCheckButton action={answering({ status })}>Aldatu</StartCheckButton>);

		await user.click(screen.getByRole("button", { name: "Aldatu" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(text);
	});
});
