import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { defaultDesign, type QrDesign } from "../../../domain/qr-design";
import { BoxFrameTextOutliner } from "../../__testing__/box-frame-text-outliner";
import { FakeImageRasterizer } from "../../__testing__/fake-image-rasterizer";
import { InMemoryFileSaver } from "../../__testing__/in-memory-file-saver";
import { LinkQrDesigner } from "../link-qr-designer";

const SAVED: QrDesign = { ...defaultDesign("Gabonak"), dots: "square" };

interface Options {
	readonly downloadable?: boolean;
	readonly savedDesign?: QrDesign;
	readonly unreadable?: boolean;
	/** What saving answers; `"offline"` rejects, as a failed request does. */
	readonly answer?: string;
}

/** Stands in for the Server Action: keeps what it was asked to save, and answers as told. */
class FakeDesignSaver {
	readonly calls: QrDesign[] = [];
	readonly #answer: string;

	constructor(answer: string) {
		this.#answer = answer;
	}

	readonly save = async (
		_code: string,
		design: QrDesign,
	): Promise<{ readonly status: string }> => {
		this.calls.push(design);
		if (this.#answer === "offline") {
			throw new Error("offline");
		}
		return await Promise.resolve({ status: this.#answer });
	};
}

function setup({ downloadable = true, savedDesign, unreadable, answer = "saved" }: Options = {}) {
	const user = userEvent.setup();
	const saver = new InMemoryFileSaver();
	const designs = new FakeDesignSaver(answer);
	render(
		<LinkQrDesigner
			code="abc234"
			name="Udaberriko kontzertua"
			destinationHost="www.adibidea.eus"
			downloadable={downloadable}
			blockedPage="kode.eus/esteka-blokeatuta"
			savedDesign={savedDesign}
			unreadable={unreadable}
			save={designs.save}
			rasterizer={new FakeImageRasterizer({ webp: true })}
			saver={saver}
			outliner={new BoxFrameTextOutliner()}
		/>,
	);
	return { user, saver, calls: designs.calls };
}

const SAVE = { name: "Gorde diseinua" };
const DOWNLOAD = { name: "Deskargatu PNG" };

describe("LinkQrDesigner", () => {
	it("names the address the code holds and opens on the default design", () => {
		setup();

		expect(screen.getByText(/QR honek HTTPS:\/\/KODE\.EUS\/Q\/ABC234 du\./u)).toBeVisible();
		expect(screen.getByRole("textbox", { name: "Markoaren testua" })).toHaveValue("Eskaneatu");
		expect(screen.getByText("Eskaneatzean: www.adibidea.eus irekiko du.")).toBeVisible();
		expect(
			screen.getByRole("img", { name: "Udaberriko kontzertua estekaren QR kodea" }),
		).toBeVisible();
	});

	it("opens on the saved design, with nothing to save", () => {
		setup({ savedDesign: SAVED });

		expect(screen.getByRole("textbox", { name: "Markoaren testua" })).toHaveValue("Gabonak");
		expect(screen.getByRole("button", SAVE)).toBeDisabled();
	});

	it("opens on the default design with a notice when the saved one is unreadable", () => {
		setup({ unreadable: true });

		expect(screen.getByText(/ezin izan da irakurri/u)).toBeVisible();
		expect(screen.getByRole("textbox", { name: "Markoaren testua" })).toHaveValue("Eskaneatu");
		expect(screen.getByRole("button", SAVE)).toBeEnabled();
	});

	it("saves a first design, confirms it, and is off again until the design changes", async () => {
		const { user, calls } = setup();

		await user.click(screen.getByRole("button", SAVE));

		expect(await screen.findByText("Diseinua gordeta.")).toBeVisible();
		expect(calls).toEqual([defaultDesign("Eskaneatu")]);
		expect(screen.getByRole("button", SAVE)).toBeDisabled();

		await user.clear(screen.getByRole("textbox", { name: "Markoaren testua" }));
		await user.type(screen.getByRole("textbox", { name: "Markoaren testua" }), "Kaixo");

		expect(screen.getByRole("button", SAVE)).toBeEnabled();
		expect(screen.queryByText("Diseinua gordeta.")).toBeNull();
	});

	it("turns the button on when the saved design is changed", async () => {
		const { user } = setup({ savedDesign: SAVED });

		await user.type(screen.getByRole("textbox", { name: "Markoaren testua" }), "!");

		expect(screen.getByRole("button", SAVE)).toBeEnabled();
	});

	it("says when saving failed, and keeps the button on", async () => {
		const { user } = setup({ answer: "offline" });

		await user.click(screen.getByRole("button", SAVE));

		expect(await screen.findByText(/Ezin izan da diseinua gorde/u)).toBeVisible();
		expect(screen.getByRole("button", SAVE)).toBeEnabled();
	});

	it("saves the design before it downloads the file", async () => {
		const { user, saver, calls } = setup();

		await user.click(screen.getByRole("button", DOWNLOAD));

		expect(await screen.findByText("Deskargatuta: kode-abc234.png")).toBeVisible();
		expect(calls).toEqual([defaultDesign("Eskaneatu")]);
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-abc234.png"]);
		expect(screen.getByRole("button", SAVE)).toBeDisabled();
	});

	it("does not save again to download a design that is already saved", async () => {
		const { user, calls } = setup({ savedDesign: SAVED });

		await user.click(screen.getByRole("button", DOWNLOAD));

		expect(await screen.findByText("Deskargatuta: kode-abc234.png")).toBeVisible();
		expect(calls).toEqual([]);
	});

	it("still downloads the file, with a notice, when the save fails", async () => {
		const { user, saver } = setup({ answer: "not-found" });

		await user.click(screen.getByRole("button", DOWNLOAD));

		expect(await screen.findByText("Deskargatuta: kode-abc234.png")).toBeVisible();
		expect(
			screen.getByText("Fitxategia deskargatu da, baina diseinua ez da gorde."),
		).toBeVisible();
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-abc234.png"]);
	});

	it("saves a design with poor contrast", async () => {
		const poor: QrDesign = {
			...SAVED,
			colours: { ...SAVED.colours, qr: "#FEFEFE", background: "#FFFFFF" },
		};
		const { user, calls } = setup({ savedDesign: poor });
		await user.type(screen.getByRole("textbox", { name: "Markoaren testua" }), "!");

		await user.click(screen.getByRole("button", SAVE));

		expect(await screen.findByText("Diseinua gordeta.")).toBeVisible();
		expect(calls.map((design) => design.colours.qr)).toEqual(["#FEFEFE"]);
	});

	it("keeps save and download off for a blocked link, and says where its code leads", () => {
		setup({ downloadable: false });

		expect(screen.getByRole("button", DOWNLOAD)).toBeDisabled();
		expect(screen.getByRole("button", SAVE)).toBeDisabled();
		expect(screen.getByText(/kode\.eus\/esteka-blokeatuta/u)).toBeVisible();
		expect(screen.getByRole("tablist")).toBeVisible();
	});
});
