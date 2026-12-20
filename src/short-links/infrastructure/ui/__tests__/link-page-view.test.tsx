import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, StatusChangeAnswer } from "../../web/link-list-handlers";
import { stubThumbnail } from "../__testing__/stub-thumbnail";
import { LinkPageView } from "../link-page-view";
import type { ShortLinkFormProps } from "../short-link-form";

const LINK: ShortLinkView = {
	code: "abc234",
	destination: "https://www.adibidea.eus/kontzertuak",
	title: "Udaberriko kontzertua",
	source: undefined,
	medium: undefined,
	campaign: undefined,
	status: "active",
	createdAt: new Date("2026-12-09T10:00:00.000Z"),
	updatedAt: new Date("2026-12-09T10:00:00.000Z"),
};

const EDIT = vi.fn<ShortLinkFormProps["action"]>();
const PAUSE = vi.fn<FormAction<StatusChangeAnswer<"paused">>>();
const RESUME = vi.fn<FormAction<StatusChangeAnswer<"resumed">>>();

const LINKS = {
	active: LINK,
	blocked: { ...LINK, status: "blocked" },
} as const satisfies Record<string, ShortLinkView>;

function renderPage(status: keyof typeof LINKS) {
	render(
		<LinkPageView
			link={LINKS[status]}
			notice={undefined}
			edit={EDIT}
			pause={PAUSE}
			resume={RESUME}
			thumbnail={stubThumbnail}
		/>,
	);
}

describe("the link's page", () => {
	it("says why a blocked link is blocked, and that a safe destination unblocks it", () => {
		renderPage("blocked");

		const notice = screen.getByText(/^Segurtasunagatik blokeatu dugu esteka hau/u);
		expect(notice).toHaveTextContent(
			"Aldatu helmuga helbide seguru batera eta berriro aktibatuko da.",
		);
		expect(screen.getByRole("banner")).toHaveTextContent("Blokeatuta");
		expect(screen.queryByRole("switch")).not.toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "Egoera" })).getByRole("link", {
				name: "Ezabatu laburdura…",
			}),
		).toBeInTheDocument();
	});

	it("has no notice and has the switch for an active link", () => {
		renderPage("active");

		expect(screen.queryByText(/Segurtasunagatik blokeatu dugu/u)).not.toBeInTheDocument();
		expect(screen.getByRole("switch", { name: "Aktibo" })).toBeChecked();
	});
});
