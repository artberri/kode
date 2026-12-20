import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { stubThumbnail } from "../__testing__/stub-thumbnail";
import { LinkStatusProvider } from "../link-status-switch";
import { ShortLinkHeader } from "../short-link-header";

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

/** The example link, with the changes a test makes. */
function linkWith(changes: Partial<ShortLinkView>): ShortLinkView {
	return { ...LINK, ...changes };
}

const PAUSE = vi.fn<FormAction<StatusChangeAnswer<"paused">>>();
const RESUME = vi.fn<FormAction<StatusChangeAnswer<"resumed">>>();

function setup(changes: Partial<ShortLinkView> = {}) {
	const link = linkWith(changes);
	render(
		<LinkStatusProvider
			code={link.code}
			active={link.status === "active"}
			blocked={link.status === "blocked"}
			pause={PAUSE}
			resume={RESUME}
		>
			<ShortLinkHeader link={link} thumbnail={stubThumbnail} />
		</LinkStatusProvider>,
	);
}

describe("ShortLinkHeader", () => {
	it("shows the short address as the page's heading, under the link's name, and where it leads", () => {
		setup();

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("kode.eus/k/abc234");
		expect(screen.getByText("Laburdura · Udaberriko kontzertua")).toBeInTheDocument();
		expect(screen.getByText(LINK.destination)).toHaveAttribute("title", LINK.destination);
	});

	it("names the link by its destination's host when it has no title", () => {
		setup({ title: undefined });

		expect(screen.getByText("Laburdura · www.adibidea.eus")).toBeInTheDocument();
	});

	it("copies the short link, and opens it in a new tab", () => {
		setup();

		expect(screen.getByRole("button", { name: "Kopiatu" })).toBeInTheDocument();
		const open = screen.getByRole("link", { name: /^Ireki/u });
		expect(open).toHaveAttribute("href", "https://kode.eus/k/abc234");
		expect(open).toHaveAttribute("target", "_blank");
	});

	it("says whether the link is active", () => {
		setup();

		expect(screen.getByRole("banner")).toHaveTextContent("Aktibo");
		expect(screen.queryByRole("switch")).not.toBeInTheDocument();
	});

	it("says a paused link is paused", () => {
		setup({ status: "paused" });

		expect(screen.getByRole("banner")).toHaveTextContent("Etenda");
	});

	it("says a blocked link is blocked", () => {
		setup({ status: "blocked" });

		expect(screen.getByRole("banner")).toHaveTextContent("Blokeatuta");
	});

	it("opens the QR tab from its QR thumbnail", () => {
		setup();

		expect(
			screen.getByRole("link", { name: "QR kodea: Udaberriko kontzertua" }),
		).toHaveAttribute("href", "/laburdurak/abc234/qr");
	});
});
