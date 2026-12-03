import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { downloadButton, pickType, preview, setup } from "../__testing__/qr-generator.harness";

const TITLE = "Izenburua";
const START = "Hasiera";
const END = "Amaiera (aukerakoa)";
const ALL_DAY = "Egun osoa";

/** The browser's picker can't be typed into in happy-dom, so change the value as it would. */
function pick(label: string, value: string) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function section(title: string): HTMLDetailsElement {
	const details = screen.getByText(title, { selector: "summary" }).closest("details");
	if (details === null) {
		throw new Error(`${title} isn't a section`);
	}
	return details;
}

function scanLine(): HTMLElement | null {
	return screen.queryByText("Eskaneatzean:")?.closest("p") ?? null;
}

async function typeEvent(user: ReturnType<typeof setup>["user"]) {
	await pickType(user, "Ekitaldia");
	await user.type(screen.getByRole("textbox", { name: TITLE }), "Bertso saioa");
	pick(START, "2026-12-12T19:00");
}

describe("QrGenerator's Ekitaldia", () => {
	it("needs a title and a start, and offers to add the event to the calendar", async () => {
		const { user } = setup();
		await pickType(user, "Ekitaldia");
		await user.type(screen.getByRole("textbox", { name: TITLE }), "Bertso saioa");
		expect(downloadButton()).toBeDisabled();

		pick(START, "2026-12-12T19:00");

		expect(preview()).toHaveAccessibleName("QR kodearen aurrebista: Bertso saioa ekitaldia");
		expect(scanLine()).toHaveTextContent(
			"Eskaneatzean: Bertso saioa egutegian gehitzea proposatuko du.",
		);
		expect(downloadButton()).toBeEnabled();
	});

	it("names the browser's time zone under the dates", async () => {
		const { user } = setup();
		await pickType(user, "Ekitaldia");
		const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

		expect(screen.getByRole("switch", { name: ALL_DAY })).toHaveAccessibleDescription(
			`Orduak zure ordu-eremukoak dira (${zone}), eta egutegian ordu berean agertuko dira.`,
		);
	});

	it("moves the end with a start that passes it, keeping the length", async () => {
		const { user } = setup();
		await typeEvent(user);
		pick(END, "2026-12-12T21:00");

		pick(START, "2026-12-12T20:00");
		expect(screen.getByLabelText(END)).toHaveValue("2026-12-12T21:00");

		pick(START, "2026-12-12T22:30");
		// 20:00 to 21:00 is an hour long, and stays so.
		expect(screen.getByLabelText(END)).toHaveValue("2026-12-12T23:30");
		expect(screen.getByLabelText(END)).toHaveAttribute("min", "2026-12-12T22:30");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("refuses an end set before the start", async () => {
		const { user } = setup();
		await typeEvent(user);

		pick(END, "2026-12-12T18:00");

		expect(screen.getByRole("alert")).toHaveTextContent(
			"Amaiera ezin da hasiera baino lehenago izan.",
		);
		expect(
			screen.getByRole("img", { name: "QR kodearen aurrebista, ekitaldi baten zain" }),
		).toBeVisible();
	});

	it("asks for dates only with Egun osoa, and brings the times back", async () => {
		const { user } = setup();
		await typeEvent(user);
		pick(END, "2026-12-13T10:00");
		const timed = preview().innerHTML;

		await user.click(screen.getByRole("switch", { name: ALL_DAY }));
		expect(screen.getByLabelText(START)).toHaveAttribute("type", "date");
		expect(screen.getByLabelText(START)).toHaveValue("2026-12-12");
		expect(screen.getByLabelText(END)).toHaveAttribute("type", "date");
		expect(screen.getByLabelText(END)).toHaveValue("2026-12-13");
		expect(preview().innerHTML).not.toBe(timed);

		pick(START, "2026-12-11");
		await user.click(screen.getByRole("switch", { name: ALL_DAY }));
		expect(screen.getByLabelText(START)).toHaveValue("2026-12-11T19:00");
	});

	it("keeps Azalpena and the link closed, with Lekua always shown", async () => {
		const { user } = setup();
		await pickType(user, "Ekitaldia");

		expect(screen.getByRole("textbox", { name: "Lekua (aukerakoa)" })).toBeVisible();
		expect(section("Azalpena").open).toBe(false);
		expect(section("Esteka (sarrerak, izen-ematea)").open).toBe(false);
	});
});
