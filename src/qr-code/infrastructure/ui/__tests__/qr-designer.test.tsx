import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { defaultDesign, type QrDesign } from "../../../domain/qr-design";
import { PREVIEW_NAME, PRIVACY, setupDesigner } from "../__testing__/qr-designer.harness";

describe("QrDesigner", () => {
	it("shows the design, the preview of the payload and the download, with no content step", () => {
		setupDesigner();

		expect(screen.getByRole("img", { name: PREVIEW_NAME })).toBeVisible();
		expect(screen.getByRole("tablist")).toBeVisible();
		expect(screen.getByRole("button", { name: "Deskargatu PNG" })).toBeEnabled();
		expect(
			screen.queryByRole("textbox", { name: "Nora eraman behar du zure QRak?" }),
		).toBeNull();
		expect(screen.getByText(PRIVACY)).toBeVisible();
	});

	it("numbers its sections only when asked", () => {
		const { unmount } = renderNumbered(false);
		expect(screen.queryByText(/^\d · /u)).toBeNull();
		expect(screen.getByText("Diseinua")).toBeVisible();
		unmount();

		renderNumbered(true);
		expect(screen.getByText("2 · Diseinua")).toBeVisible();
		expect(screen.getByText("3 · Deskarga")).toBeVisible();
	});

	it("saves kode-<base>.png through the saver", async () => {
		const { user, saver } = setupDesigner();

		await user.click(screen.getByRole("button", { name: "Deskargatu PNG" }));

		expect(await screen.findByText("Deskargatuta: kode-nire-esteka.png")).toBeVisible();
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-nire-esteka.png"]);
	});

	it("opens on the given design and reports each change", async () => {
		const onDesignChange = vi.fn<(design: QrDesign) => void>();
		const openingDesign = { ...defaultDesign("Eskaneatu"), frameText: "Ireki hau" };
		const { user } = setupDesigner({ openingDesign, onDesignChange });
		const field = screen.getByRole("textbox", { name: "Markoaren testua" });
		expect(field).toHaveValue("Ireki hau");

		await user.type(field, "!");

		expect(onDesignChange).toHaveBeenLastCalledWith({
			...openingDesign,
			frameText: "Ireki hau!",
		});
	});
});

function renderNumbered(numbered: boolean) {
	return { unmount: setupDesigner({ numbered }).unmount };
}
