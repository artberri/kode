import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { BoxFrameTextOutliner } from "../../__testing__/box-frame-text-outliner";
import { FakeImageRasterizer } from "../../__testing__/fake-image-rasterizer";
import { InMemoryFileSaver } from "../../__testing__/in-memory-file-saver";
import { LinkQrDesigner } from "../link-qr-designer";

function setup(downloadable: boolean) {
	const user = userEvent.setup();
	const saver = new InMemoryFileSaver();
	render(
		<LinkQrDesigner
			code="abc234"
			name="Udaberriko kontzertua"
			destinationHost="www.adibidea.eus"
			downloadable={downloadable}
			blockedPage="kode.eus/esteka-blokeatuta"
			rasterizer={new FakeImageRasterizer({ webp: true })}
			saver={saver}
			outliner={new BoxFrameTextOutliner()}
		/>,
	);
	return { user, saver };
}

describe("LinkQrDesigner", () => {
	it("names the address the code holds and opens on the default design", () => {
		setup(true);

		expect(screen.getByText(/QR honek HTTPS:\/\/KODE\.EUS\/Q\/ABC234 du\./u)).toBeVisible();
		expect(screen.getByRole("textbox", { name: "Markoaren testua" })).toHaveValue("Eskaneatu");
		expect(screen.getByText("Eskaneatzean: www.adibidea.eus irekiko du.")).toBeVisible();
		expect(
			screen.getByRole("img", { name: "Udaberriko kontzertua estekaren QR kodea" }),
		).toBeVisible();
	});

	it("downloads kode-<code>.png", async () => {
		const { user, saver } = setup(true);

		await user.click(screen.getByRole("button", { name: "Deskargatu PNG" }));

		expect(await screen.findByText("Deskargatuta: kode-abc234.png")).toBeVisible();
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-abc234.png"]);
	});

	it("keeps the download off for a blocked link, and says where its code leads", () => {
		setup(false);

		expect(screen.getByRole("button", { name: "Deskargatu PNG" })).toBeDisabled();
		expect(screen.getByText(/kode\.eus\/esteka-blokeatuta/u)).toBeVisible();
		expect(screen.getByRole("tablist")).toBeVisible();
	});
});
