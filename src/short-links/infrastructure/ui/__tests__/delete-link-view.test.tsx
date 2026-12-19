import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { FormAction } from "../../web/link-list-handlers";
import type { DeleteAnswer } from "../../web/link-page-handlers";
import { DeleteLinkView } from "../delete-link-view";

const LINK = {
	code: "abc234",
	title: "Udaberriko kontzertua",
	destination: "https://www.adibidea.eus/",
} as const;

function setup() {
	const action = vi.fn<FormAction<DeleteAnswer>>(() =>
		Promise.resolve({ status: "deleted", redirectTo: "/laburdurak?ezabatuta=1" }),
	);
	render(<DeleteLinkView link={LINK} action={action} />);
	return action;
}

describe("DeleteLinkView", () => {
	it("asks, naming the link, and lists what is lost", () => {
		setup();

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
			"Laburdura hau ezabatu?",
		);
		expect(screen.getByText("Udaberriko kontzertua")).toBeInTheDocument();
		const lost = within(screen.getByRole("list")).getAllByRole("listitem");
		expect(lost[0]).toHaveTextContent(
			"Laburdura eta bere QR kodeek ez dute gehiago funtzionatuko, inprimatuta daudenek ere.",
		);
		expect(lost.at(-1)).toHaveTextContent("Kodea ez dugu inoiz berriro erabiliko");
	});

	it("offers to pause the link instead, on its page", () => {
		setup();

		expect(screen.getByRole("link", { name: "Eten ezazu" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234",
		);
		expect(screen.getByRole("link", { name: "Ezeztatu" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234",
		);
	});

	it("deletes only on Ezabatu betiko, posting the link's code", async () => {
		const action = setup();

		expect(action).not.toHaveBeenCalled();
		await userEvent.setup().click(screen.getByRole("button", { name: "Ezabatu betirako" }));

		expect(action.mock.calls[0]?.[1].get("code")).toBe("abc234");
	});
});
