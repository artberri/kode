import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FormAction, PasteAnswer } from "../../web/link-list-handlers";
import { PasteLinkForm } from "../paste-link-form";

describe("PasteLinkForm", () => {
	it("posts what was pasted as the destination", async () => {
		const user = userEvent.setup();
		const action = vi.fn<FormAction<PasteAnswer>>(() =>
			Promise.resolve({ status: "idle", destination: "" }),
		);
		render(<PasteLinkForm action={action} />);

		await user.type(
			screen.getByRole("textbox", { name: "Esteka luzea" }),
			"adibidea.eus/kontzertuak",
		);
		await user.click(screen.getByRole("button", { name: "Laburtu" }));

		expect(action).toHaveBeenCalledOnce();
		expect(action.mock.calls[0]?.[1].get("destination")).toBe("adibidea.eus/kontzertuak");
	});

	it.each([
		["invalid-destination", "Helbide hori ez da baliozkoa. Adibidez: adibidea.eus/orria"],
		["loop", "Hori KODE laburdura bat da dagoeneko. Itsatsi jatorrizko helbidea."],
	] as const)("says why a %s destination wasn't shortened, keeping it", async (status, text) => {
		const user = userEvent.setup();
		const action = vi.fn<FormAction<PasteAnswer>>(() =>
			Promise.resolve({ status, destination: "kode.eus/k/abc234" }),
		);
		render(<PasteLinkForm action={action} />);

		await user.type(screen.getByRole("textbox", { name: "Esteka luzea" }), "kode.eus/k/abc234");
		await user.click(screen.getByRole("button", { name: "Laburtu" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(text);
		expect(screen.getByRole("textbox", { name: "Esteka luzea" })).toHaveValue(
			"kode.eus/k/abc234",
		);
	});
});
