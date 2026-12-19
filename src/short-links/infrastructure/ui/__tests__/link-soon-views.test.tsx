import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { LinkQrView, LinkStatsView } from "../link-soon-views";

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

describe.each([
	{ View: LinkQrView, tab: "QR kodea", heading: "Laburdura honen QR kodea" },
	{ View: LinkStatsView, tab: "Estatistikak", heading: "Laburdura honen estatistikak" },
])("the link's $tab tab", ({ View, tab, heading }) => {
	it("shows the link's header, with its tab marked", () => {
		render(<View link={LINK} pause={pause} resume={resume} />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("kode.eus/k/abc234");
		expect(
			within(screen.getByRole("navigation", { name: "Laburdura" })).getByRole("link", {
				name: tab,
			}),
		).toHaveAttribute("aria-current", "page");
	});

	it("says what is coming, and has nothing to press in its place", () => {
		render(<View link={LINK} pause={pause} resume={resume} />);

		const panel = screen.getByRole("region", { name: heading });
		expect(panel).toHaveTextContent("laster");
		expect(within(panel).queryByRole("button")).not.toBeInTheDocument();
		expect(within(panel).queryByRole("link")).not.toBeInTheDocument();
	});
});
