import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { FrameTextOutliner } from "../../../application/frame-text-outliner";
import { defaultDesign } from "../../../domain/qr-design";
import { BoxFrameTextOutliner } from "../../__testing__/box-frame-text-outliner";
import { FakeImageRasterizer } from "../../__testing__/fake-image-rasterizer";
import { InMemoryFileSaver } from "../../__testing__/in-memory-file-saver";
import { QrCodesView, type QrCodesViewProps } from "../qr-codes-view";

/** Counts how many times the font is loaded: it must wait for a download. */
class CountingOutliner implements FrameTextOutliner {
	loads = 0;
	readonly #inner = new BoxFrameTextOutliner();

	async load() {
		this.loads += 1;
		return await this.#inner.load();
	}
}

const FIRST = {
	code: "abc234",
	designHref: "/laburdurak/abc234/qr",
	name: "Gabonetako azoka",
	destination: "https://example.com/azoka",
	design: { ...defaultDesign("Gabonak"), dots: "square" },
	status: <span>Aktibo</span>,
	blocked: false,
} as const;
const SECOND = {
	code: "xyz789",
	designHref: "/laburdurak/xyz789/qr",
	name: "example.org",
	destination: "https://example.org/",
	design: defaultDesign("Eskaneatu"),
	status: <span>Blokeatuta</span>,
	blocked: true,
} as const;

const TWO_CODES = [FIRST, SECOND];

function setup(props: Partial<QrCodesViewProps> = {}) {
	const user = userEvent.setup();
	const saver = new InMemoryFileSaver();
	const outliner = new CountingOutliner();
	render(
		<QrCodesView
			codes={TWO_CODES}
			total={2}
			nextHref={undefined}
			search=""
			rasterizer={new FakeImageRasterizer({ webp: true })}
			saver={saver}
			outliner={outliner}
			{...props}
		/>,
	);
	return { user, saver, outliner };
}

/** The card of the link with this name. */
function cardOf(name: string): HTMLElement {
	const card = screen.getByRole("heading", { name }).closest("article");
	if (card === null) {
		throw new Error(`No card for ${name}`);
	}
	return card;
}

describe("QrCodesView", () => {
	it("lists each code with its name, destination and status, and the way to its design", () => {
		setup();

		const first = within(cardOf("Gabonetako azoka"));
		expect(first.getByText("https://example.com/azoka")).toBeVisible();
		expect(first.getByText("Aktibo")).toBeVisible();
		expect(first.getByText("Eskaneatzeak: laster")).toBeVisible();
		expect(first.getByRole("link", { name: "Diseinua: Gabonetako azoka" })).toHaveAttribute(
			"href",
			"/laburdurak/abc234/qr",
		);
		expect(within(cardOf("example.org")).getByText("Blokeatuta")).toBeVisible();
		expect(screen.getByRole("heading", { name: "2 QR kode" })).toBeVisible();
	});

	it("downloads kode-<code>.png in the saved design, loading the font only on the click", async () => {
		const { user, saver, outliner } = setup();

		expect(outliner.loads).toBe(0);
		await user.click(
			within(cardOf("Gabonetako azoka")).getByRole("button", {
				name: "Deskargatu: Gabonetako azoka",
			}),
		);

		expect(await screen.findByText("Deskargatuta: kode-abc234.png")).toBeVisible();
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-abc234.png"]);
		expect(outliner.loads).toBe(1);
	});

	it("keeps Deskargatu off on a blocked link's card only", () => {
		setup();

		expect(
			within(cardOf("Gabonetako azoka")).getByRole("button", {
				name: "Deskargatu: Gabonetako azoka",
			}),
		).toBeEnabled();
		expect(
			within(cardOf("example.org")).getByRole("button", { name: "Deskargatu: example.org" }),
		).toBeDisabled();
	});

	it("says the download failed when the file can't be made", async () => {
		const { user } = setup({
			outliner: {
				load: async () => await Promise.reject(new Error("font")),
			},
		});

		await user.click(
			within(cardOf("Gabonetako azoka")).getByRole("button", {
				name: "Deskargatu: Gabonetako azoka",
			}),
		);

		expect(
			await screen.findByText("Ezin izan dugu QRa deskargatu. Saiatu berriro."),
		).toBeVisible();
	});

	it("offers the next page and keeps the search in its box", () => {
		setup({ search: "azoka", total: 60, nextHref: "/qr-kodeak?q=azoka&ondoren=1" });

		expect(screen.getByRole("searchbox", { name: "Bilatu QR kodeak" })).toHaveValue("azoka");
		expect(screen.getByRole("link", { name: "Hurrengoa" })).toHaveAttribute(
			"href",
			"/qr-kodeak?q=azoka&ondoren=1",
		);
	});

	it("says a search found nothing, and keeps the search box", () => {
		setup({ codes: [], total: 0, search: "zzz" });

		expect(screen.getByText("Ez dago bilaketarekin bat datorren QR koderik.")).toBeVisible();
		expect(screen.getByRole("searchbox")).toHaveValue("zzz");
	});

	it("shows an empty state with Sortu QR kodea when no link has a design", () => {
		setup({ codes: [], total: 0 });

		expect(screen.queryByRole("article")).toBeNull();
		expect(screen.getByRole("link", { name: "Sortu QR kodea" })).toHaveAttribute(
			"href",
			"/qr-kodeak/berria",
		);
	});

	it("has Sortu QR kodea above a list that has codes", () => {
		setup();

		expect(screen.getByRole("link", { name: "Sortu QR kodea" })).toHaveAttribute(
			"href",
			"/qr-kodeak/berria",
		);
	});
});
