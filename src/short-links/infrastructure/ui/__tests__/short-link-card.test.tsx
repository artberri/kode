import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { stubThumbnail } from "../__testing__/stub-thumbnail";
import { ShortLinkCard } from "../short-link-card";

const LINK: ShortLinkView = {
	code: "abc234",
	destination: "https://www.adibidea.eus/kontzertuak/udaberria-2027?sarrerak=bai",
	title: "Udaberriko kontzertua",
	source: undefined,
	medium: undefined,
	campaign: undefined,
	status: "active",
	createdAt: new Date("2026-12-09T10:00:00.000Z"),
	updatedAt: new Date("2026-12-09T10:00:00.000Z"),
};

const pause = vi.fn<FormAction<StatusChangeAnswer<"paused">>>();
const resume = vi.fn<FormAction<StatusChangeAnswer<"resumed">>>();

/** The example link, with the changes a test makes. */
function linkWith(changes: Partial<ShortLinkView>): ShortLinkView {
	return { ...LINK, ...changes };
}

function renderCard(changes: Partial<ShortLinkView> = {}) {
	return render(
		<ShortLinkCard
			link={linkWith(changes)}
			pause={pause}
			resume={resume}
			thumbnail={stubThumbnail}
		/>,
	);
}

function card(): HTMLElement {
	return screen.getByRole("article");
}

function menu(): HTMLElement {
	const details = screen.getByLabelText(/^Aukera gehiago: /u).closest("details");
	if (details === null) {
		throw new Error("The card has no menu");
	}
	return details;
}

describe("ShortLinkCard", () => {
	it("shows the title, the short address, the destination, the status and the date", () => {
		renderCard();

		expect(within(card()).getByRole("heading", { level: 3 })).toHaveTextContent(
			"Udaberriko kontzertua",
		);
		expect(card()).toHaveTextContent("kode.eus/k/abc234");
		expect(card()).toHaveTextContent("Aktibo");
		expect(within(card()).getByText("2026/12/09")).toHaveAttribute(
			"datetime",
			"2026-12-09T10:00:00.000Z",
		);
	});

	it("cuts the destination short, with the whole address on hover", () => {
		renderCard();

		const destination = within(card()).getByText(LINK.destination);
		expect(destination).toHaveAttribute("title", LINK.destination);
		expect(destination).toHaveClass("truncate");
	});

	it("names the link by its destination's host when it has no title", () => {
		renderCard({ title: undefined });

		expect(within(card()).getByRole("heading", { level: 3 })).toHaveTextContent(
			"www.adibidea.eus",
		);
		expect(screen.getByLabelText("Aukera gehiago: www.adibidea.eus")).toBeInTheDocument();
	});

	it("says a paused link is paused", () => {
		renderCard({ status: "paused" });

		expect(card()).toHaveTextContent("Etenda");
		expect(card()).not.toHaveTextContent("Aktibo");
	});

	it("copies the short link's whole address", () => {
		renderCard();

		expect(
			within(card()).getByRole("button", { name: "Kopiatu kode.eus/k/abc234" }),
		).toBeInTheDocument();
	});

	it("opens the short link in a new tab from its menu", () => {
		renderCard();

		const open = within(menu()).getByRole("link", { name: /^Ireki/u });
		expect(open).toHaveAttribute("href", "https://kode.eus/k/abc234");
		expect(open).toHaveAttribute("target", "_blank");
	});

	it("pauses an active link from its menu, with a form that names its code", () => {
		renderCard();

		const button = within(menu()).getByRole("button", { name: "Eten" });
		const form = button.closest("form");
		expect(form).not.toBeNull();
		expect(form?.querySelector('input[type="hidden"][name="code"]')).toHaveValue("abc234");
		expect(within(menu()).queryByRole("button", { name: "Aktibatu" })).not.toBeInTheDocument();
	});

	it("resumes a paused link from its menu", () => {
		renderCard({ status: "paused" });

		expect(within(menu()).getByRole("button", { name: "Aktibatu" })).toBeInTheDocument();
		expect(within(menu()).queryByRole("button", { name: "Eten" })).not.toBeInTheDocument();
	});

	it("opens the link's page from its title", () => {
		renderCard();

		expect(
			within(within(card()).getByRole("heading", { level: 3 })).getByRole("link", {
				name: "Udaberriko kontzertua",
			}),
		).toHaveAttribute("href", "/laburdurak/abc234");
	});

	it("edits and deletes the link from its menu, on its pages", () => {
		renderCard();

		expect(within(menu()).getByRole("link", { name: "Editatu" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234",
		);
		expect(within(menu()).getByRole("link", { name: "Ezabatu…" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234/ezabatu",
		);
	});

	it("opens the link's QR tab from its thumbnail and its menu", () => {
		renderCard();

		expect(
			within(card()).getByRole("link", { name: "QR kodea: Udaberriko kontzertua" }),
		).toHaveAttribute("href", "/laburdurak/abc234/qr");
		expect(within(menu()).getByRole("link", { name: "QR kodea" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234/qr",
		);
	});

	it("says the clicks are coming soon, rather than count none", () => {
		renderCard();

		expect(card()).toHaveTextContent("Klikak: laster");
		expect(card()).not.toHaveTextContent(/Klikak: \d/u);
	});

	it("shows a blocked link as Blokeatuta, with why, and offers neither pause nor resume", () => {
		renderCard({ status: "blocked" });

		expect(within(card()).getByText("Blokeatuta")).toBeInTheDocument();
		expect(
			within(card()).getByText(
				"Segurtasunagatik blokeatu dugu. Aldatu helmuga helbide seguru batera, berriro aktibatzeko.",
			),
		).toBeInTheDocument();
		const items = within(menu());
		expect(items.queryByRole("button", { name: "Eten" })).not.toBeInTheDocument();
		expect(items.queryByRole("button", { name: "Aktibatu" })).not.toBeInTheDocument();
		expect(items.getByRole("link", { name: "Editatu" })).toBeInTheDocument();
	});
});
