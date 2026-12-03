import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { Disclosure } from "../disclosure";
import { TextField } from "../text-field";

function Harness({ defaultOpen = false }: { readonly defaultOpen?: boolean }) {
	const [organisation, setOrganisation] = useState("");
	return (
		<Disclosure title="Lana" defaultOpen={defaultOpen}>
			<TextField
				id="org"
				label="Erakundea"
				optional
				value={organisation}
				onChange={setOrganisation}
			/>
		</Disclosure>
	);
}

function row(): HTMLElement {
	return screen.getByText("Lana", { selector: "summary" });
}

function section(): HTMLDetailsElement {
	const details = row().closest("details");
	if (details === null) {
		throw new Error("The row isn't in a details");
	}
	return details;
}

describe("Disclosure", () => {
	it("starts closed, with its title on the row", () => {
		render(<Harness />);

		expect(section().open).toBe(false);
		expect(screen.getByRole("textbox", { name: "Erakundea (aukerakoa)" })).not.toBeVisible();
	});

	it("starts open with defaultOpen", () => {
		render(<Harness defaultOpen />);

		expect(section().open).toBe(true);
		expect(screen.getByRole("textbox", { name: "Erakundea (aukerakoa)" })).toBeVisible();
	});

	it("opens and closes with a click", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(row());
		expect(section().open).toBe(true);

		await user.click(row());
		expect(section().open).toBe(false);
	});

	// Enter and Space toggle a <summary> natively; happy-dom doesn't, so this proves the row is the
	// first thing Tab reaches and a real summary, and the keys are checked in a browser.
	it("is a native summary that Tab reaches first", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.tab();

		expect(row()).toHaveFocus();
		expect(row().tagName).toBe("SUMMARY");
	});

	it("keeps what was typed while closed", async () => {
		const user = userEvent.setup();
		render(<Harness defaultOpen />);

		await user.type(
			screen.getByRole("textbox", { name: "Erakundea (aukerakoa)" }),
			"Kafetegia",
		);
		await user.click(row());
		await user.click(row());

		expect(screen.getByRole("textbox", { name: "Erakundea (aukerakoa)" })).toHaveValue(
			"Kafetegia",
		);
	});
});
