import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { CopyButton } from "../copy-button";

describe("CopyButton", () => {
	it("is a button named for what it copies, reading Kopiatu", () => {
		render(<CopyButton text="https://kode.eus/k/abc234" name="Kopiatu kode.eus/k/abc234" />);

		const button = screen.getByRole("button", { name: "Kopiatu kode.eus/k/abc234" });
		expect(button).toHaveTextContent("Kopiatu");
	});

	it("copies the text, reads Kopiatuta, says so to screen readers and keeps focus", async () => {
		const user = userEvent.setup();
		render(<CopyButton text="https://kode.eus/k/abc234" name="Kopiatu kode.eus/k/abc234" />);
		const button = screen.getByRole("button", { name: "Kopiatu kode.eus/k/abc234" });

		await user.click(button);

		expect(await navigator.clipboard.readText()).toBe("https://kode.eus/k/abc234");
		expect(button).toHaveTextContent("Kopiatuta");
		expect(screen.getByRole("status")).toHaveTextContent("Kopiatuta");
		expect(button).toHaveFocus();
	});

	it("reads Kopiatu again a couple of seconds later", async () => {
		const user = userEvent.setup();
		render(<CopyButton text="https://kode.eus/k/abc234" />);
		const button = screen.getByRole("button", { name: "Kopiatu" });

		await user.click(button);
		expect(button).toHaveTextContent("Kopiatuta");

		// Real time: happy-dom's clipboard and fake timers don't mix.
		await waitFor(
			() => {
				expect(button).not.toHaveTextContent("Kopiatuta");
			},
			{ timeout: 3000 },
		);
		expect(button).toHaveTextContent("Kopiatu");
		expect(screen.getByRole("status")).toBeEmptyDOMElement();
	});
});
