import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction, PasteAnswer, StatusChangeAnswer } from "../../web/link-list-handlers";
import { stubThumbnail } from "../__testing__/stub-thumbnail";
import { LinksView, type LinksViewProps } from "../links-view";

function link(code: string, title?: string): ShortLinkView {
	return {
		code,
		destination: `https://${code}.adibidea.eus/`,
		title,
		source: undefined,
		medium: undefined,
		campaign: undefined,
		status: "active",
		createdAt: new Date("2026-12-09T10:00:00.000Z"),
		updatedAt: new Date("2026-12-09T10:00:00.000Z"),
	};
}

const ACTIONS = {
	paste: vi.fn<FormAction<PasteAnswer>>(),
	pause: vi.fn<FormAction<StatusChangeAnswer<"paused">>>(),
	resume: vi.fn<FormAction<StatusChangeAnswer<"resumed">>>(),
};

const THREE = [link("abc234", "Udaberriko kontzertua"), link("k7m2qx"), link("p9tw4e")];

function props(changes: Partial<LinksViewProps>): LinksViewProps {
	return {
		links: [],
		total: 0,
		next: undefined,
		search: "",
		deleted: false,
		thumbnail: stubThumbnail,
		...ACTIONS,
		...changes,
	};
}

function renderView(changes: Partial<LinksViewProps> = {}) {
	return render(<LinksView {...props(changes)} />);
}

describe("the links list", () => {
	describe("with no links", () => {
		it("shows only a large paste field under its heading, and no list or search", () => {
			renderView();

			expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
				"Itsatsi partekatu nahi duzun esteka. Laburtuko dugu.",
			);
			expect(
				screen.getByRole("textbox", { name: "Partekatzeko esteka" }),
			).toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Laburtu" })).toBeInTheDocument();
			expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
			expect(screen.queryByRole("article")).not.toBeInTheDocument();
		});
	});

	it.each([
		["with no links", {}],
		["with links", { links: THREE, total: 3 }],
	] as const)("offers the full form %s, for a title or a campaign", (_, changes) => {
		renderView(changes);

		expect(screen.getByRole("link", { name: "Erabili formulario osoa" })).toHaveAttribute(
			"href",
			"/laburdurak/berria",
		);
	});

	describe("with links", () => {
		it("puts the paste bar above a search box and the cards, counted", () => {
			renderView({ links: THREE, total: 3 });

			expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Zure laburdurak.");
			expect(
				screen.getByRole("textbox", { name: "Partekatzeko esteka" }),
			).toBeInTheDocument();
			expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("3 laburdura");
			expect(
				screen.getByRole("searchbox", { name: "Bilatu laburdurak" }),
			).toBeInTheDocument();
			expect(screen.getAllByRole("article")).toHaveLength(3);
		});

		it("searches with a plain GET form, keeping what was searched", () => {
			renderView({ links: THREE.slice(0, 1), total: 1, search: "kontzertu" });

			const search = screen.getByRole("searchbox", { name: "Bilatu laburdurak" });
			expect(search).toHaveValue("kontzertu");
			expect(search).toHaveAttribute("name", "q");
			const form = search.closest("form");
			expect(form).toHaveAttribute("method", "get");
			expect(form).toHaveAttribute("action", "/laburdurak");
		});

		it("says so when the search matches nothing, keeping the search box", () => {
			renderView({ search: "ez-dago" });

			expect(
				screen.getByText("Ez dago bilaketarekin bat datorren laburdurarik."),
			).toBeInTheDocument();
			expect(screen.getByRole("searchbox", { name: "Bilatu laburdurak" })).toHaveValue(
				"ez-dago",
			);
			expect(screen.queryByRole("article")).not.toBeInTheDocument();
		});

		it("links Hurrengoa to the next 50, keeping the search", () => {
			renderView({
				links: THREE,
				total: 120,
				next: "0193a1b2-0000-7000-8000-000000000001",
				search: "denda",
			});

			expect(screen.getByRole("link", { name: "Hurrengoa" })).toHaveAttribute(
				"href",
				"/laburdurak?q=denda&ondoren=0193a1b2-0000-7000-8000-000000000001",
			);
		});

		it("has no Hurrengoa on the last page", () => {
			renderView({ links: THREE, total: 3 });

			expect(screen.queryByRole("link", { name: "Hurrengoa" })).not.toBeInTheDocument();
		});

		it("says a link was just deleted", () => {
			renderView({ links: THREE, total: 3, deleted: true });

			expect(screen.getByText("Laburdura ezabatu da.").closest("p")).toHaveAttribute(
				"role",
				"status",
			);
		});

		it("says a link was just deleted when it was the account's last", () => {
			renderView({ deleted: true });

			expect(screen.getByText("Laburdura ezabatu da.")).toBeInTheDocument();
			expect(
				screen.getByRole("textbox", { name: "Partekatzeko esteka" }),
			).toBeInTheDocument();
		});
	});
});
