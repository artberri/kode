import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SubmitButton } from "../submit-button";

describe("SubmitButton", () => {
	it("says the form is sending until its action ends, and can't post again meanwhile", async () => {
		const user = userEvent.setup();
		const sending = Promise.withResolvers<null>();
		const action = vi.fn<(form: FormData) => Promise<void>>(async () => {
			await sending.promise;
		});
		render(
			<form action={action}>
				<SubmitButton>Hasi saioa</SubmitButton>
			</form>,
		);
		const button = screen.getByRole("button", { name: "Hasi saioa" });
		expect(button).not.toHaveAttribute("aria-disabled");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();

		await user.click(button);

		await vi.waitFor(() => {
			expect(button).toHaveAttribute("aria-disabled", "true");
		});
		expect(screen.getByRole("status")).toHaveTextContent("Bidaltzen…");
		await user.click(button);
		expect(action).toHaveBeenCalledOnce();

		sending.resolve(null);

		await vi.waitFor(() => {
			expect(button).not.toHaveAttribute("aria-disabled");
		});
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});

	it("stays pending while the page its action answered with loads", () => {
		render(
			<form>
				<SubmitButton leaving>Laburtu</SubmitButton>
			</form>,
		);

		expect(screen.getByRole("button", { name: "Laburtu" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		expect(screen.getByRole("status")).toHaveTextContent("Bidaltzen…");
	});
});
