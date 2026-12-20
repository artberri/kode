import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { stubThumbnail } from "../__testing__/stub-thumbnail";
import { LinkStatsView, LinkTabView } from "../link-tab-views";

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
const props = { link: LINK, pause, resume, thumbnail: stubThumbnail };

describe("the link's QR kodea tab", () => {
	it("shows the link's header and its tab marked, around what the route gives", () => {
		render(
			<LinkTabView {...props} tab="qr">
				<p>Diseinatzailea</p>
			</LinkTabView>,
		);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("kode.eus/k/abc234");
		expect(
			within(screen.getByRole("navigation", { name: "Laburdura" })).getByRole("link", {
				name: "QR kodea",
			}),
		).toHaveAttribute("aria-current", "page");
		expect(screen.getByText("Diseinatzailea")).toBeVisible();
		expect(
			within(screen.getByRole("banner")).getByRole("link", {
				name: "QR kodea: Udaberriko kontzertua",
			}),
		).toHaveAttribute("href", "/laburdurak/abc234/qr");
	});
});

describe("the link's Estatistikak tab", () => {
	it("shows the link's header, with its tab marked", () => {
		render(<LinkStatsView {...props} />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("kode.eus/k/abc234");
		expect(
			within(screen.getByRole("navigation", { name: "Laburdura" })).getByRole("link", {
				name: "Estatistikak",
			}),
		).toHaveAttribute("aria-current", "page");
	});

	it("says what is coming, and has nothing to press in its place", () => {
		render(<LinkStatsView {...props} />);

		const panel = screen.getByRole("region", { name: "Laburdura honen estatistikak" });
		expect(panel).toHaveTextContent("laster");
		expect(within(panel).queryByRole("button")).not.toBeInTheDocument();
		expect(within(panel).queryByRole("link")).not.toBeInTheDocument();
	});
});
