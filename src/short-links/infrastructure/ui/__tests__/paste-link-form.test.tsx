import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FormAction, PasteAnswer } from "../../web/link-list-handlers";
import { PasteLinkForm } from "../paste-link-form";

/** Where a full page load would go, in a test that stays on its page. */
function stay(_url: string | URL): void {
	// The page stays where it is.
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("PasteLinkForm", () => {
	it("keeps the pasted link, and the button pending, while the new link's page loads", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(stay);
		const user = userEvent.setup();
		const action = vi.fn<FormAction<PasteAnswer>>(() =>
			Promise.resolve({ status: "created", redirectTo: "/laburdurak/abc234?sortuta=1" }),
		);
		render(<PasteLinkForm action={action} />);
		const field = screen.getByRole("textbox", { name: "Partekatzeko esteka" });

		await user.type(field, "adibidea.eus/kontzertuak");
		await user.click(screen.getByRole("button", { name: "Laburtu" }));

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/laburdurak/abc234?sortuta=1");
		});
		expect(field).toHaveValue("adibidea.eus/kontzertuak");
		expect(screen.getByRole("button", { name: "Laburtu" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
	});

	it("posts what was pasted as the destination", async () => {
		const user = userEvent.setup();
		const action = vi.fn<FormAction<PasteAnswer>>(() =>
			Promise.resolve({ status: "idle", destination: "" }),
		);
		render(<PasteLinkForm action={action} />);

		await user.type(
			screen.getByRole("textbox", { name: "Partekatzeko esteka" }),
			"adibidea.eus/kontzertuak",
		);
		await user.click(screen.getByRole("button", { name: "Laburtu" }));

		expect(action).toHaveBeenCalledOnce();
		expect(action.mock.calls[0]?.[1].get("destination")).toBe("adibidea.eus/kontzertuak");
	});

	it.each([
		["invalid-destination", "Helbide hori ez da baliozkoa. Adibidez: adibidea.eus/orria"],
		["loop", "Hori KODE laburdura bat da dagoeneko. Itsatsi jatorrizko helbidea."],
		["ip-address", "IP helbideak ezin dira laburtu. Itsatsi webgune baten helbidea."],
		["other-shortener", "Hori beste laburtzaile baten esteka da. Itsatsi jatorrizko helbidea."],
		[
			"unsafe-destination",
			"Ezin dugu helbide hori laburtu, gure sistemak webgune arriskutsu bat dela detektatu du. Akatsa dela uste baduzu, idatzi kaixo@kode.eus helbidera.",
		],
		[
			"daily-limit",
			"Azken 24 orduetan 50 esteka sortu dituzu, gaurko gehienezkoa da. Saiatu berriro bihar.",
		],
		[
			"total-limit",
			"1.000 esteka dituzu, gehienezkoa da. Ezabatu baten bat esteka berri sortzeko.",
		],
	] as const)("says why a %s destination wasn't shortened, keeping it", async (status, text) => {
		const user = userEvent.setup();
		const action = vi.fn<FormAction<PasteAnswer>>(() =>
			Promise.resolve({ status, destination: "kode.eus/k/abc234" }),
		);
		render(<PasteLinkForm action={action} />);

		await user.type(
			screen.getByRole("textbox", { name: "Partekatzeko esteka" }),
			"kode.eus/k/abc234",
		);
		await user.click(screen.getByRole("button", { name: "Laburtu" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(text);
		expect(screen.getByRole("textbox", { name: "Partekatzeko esteka" })).toHaveValue(
			"kode.eus/k/abc234",
		);
	});
});
