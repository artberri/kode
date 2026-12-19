import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CreateShortLinkInvalid } from "../../../application/create-short-link";
import type { ShortLinkView } from "../../../application/short-link-view";
import type { FormAction } from "../../web/link-list-handlers";
import type {
	ShortLinkFormAnswer,
	ShortLinkFormState,
	ShortLinkFormValues,
} from "../../web/link-page-handlers";
import { ShortLinkForm } from "../short-link-form";

const LINK: ShortLinkView = {
	code: "abc234",
	destination: "https://www.adibidea.eus/kontzertuak",
	title: "Udaberriko kontzertua",
	source: "instagram",
	medium: "bio",
	campaign: "udaberria",
	status: "active",
	createdAt: new Date("2026-12-09T10:00:00.000Z"),
	updatedAt: new Date("2026-12-09T10:00:00.000Z"),
};

const TYPED: ShortLinkFormValues = {
	destination: "kode.eus/k/abc234",
	code: "udaberria",
	title: "Udaberriko kontzertua",
	source: "",
	medium: "",
	campaign: "",
};

/** A create action that answers the given state, once posted. */
function answering(state: ShortLinkFormState) {
	return vi.fn<FormAction<ShortLinkFormAnswer>>(() => Promise.resolve(state));
}

function renderCreate(action = answering({ status: "idle", values: TYPED })) {
	render(<ShortLinkForm mode="create" action={action} proposedCode="m4k8tq" />);
	return action;
}

function field(name: string | RegExp): HTMLElement {
	return screen.getByRole("textbox", { name });
}

async function post(): Promise<void> {
	await userEvent.setup().click(screen.getByRole("button", { name: "Sortu laburdura" }));
}

function renderEdit() {
	const action = vi.fn<FormAction<ShortLinkFormAnswer>>(() =>
		Promise.resolve({ status: "edited", redirectTo: "/laburdurak/abc234?gordeta=1" }),
	);
	render(<ShortLinkForm mode="edit" action={action} link={LINK} />);
	return action;
}

/** Where a full page load would go, in a test that stays on its page. */
function stay(_url: string | URL): void {
	// The page stays where it is.
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("ShortLinkForm", () => {
	describe("creating a link", () => {
		it("keeps what was typed, and the button pending, while the new link's page loads", async () => {
			const assign = vi.spyOn(window.location, "assign").mockImplementation(stay);
			renderCreate(
				vi.fn<FormAction<ShortLinkFormAnswer>>(() =>
					Promise.resolve({
						status: "created",
						redirectTo: "/laburdurak/udaberria?sortuta=1",
					}),
				),
			);
			const user = userEvent.setup();

			await user.type(field("Nora eraman behar du?"), "adibidea.eus");
			await user.type(field("Izenburua (aukerakoa)"), "Udaberria");
			await post();

			await vi.waitFor(() => {
				expect(assign).toHaveBeenCalledWith("/laburdurak/udaberria?sortuta=1");
			});
			expect(field("Nora eraman behar du?")).toHaveValue("adibidea.eus");
			expect(field("Izenburua (aukerakoa)")).toHaveValue("Udaberria");
			expect(screen.getByRole("button", { name: "Sortu laburdura" })).toHaveAttribute(
				"aria-disabled",
				"true",
			);
		});

		it("has the destination, a proposed code after kode.eus/k/, an optional title and a folded campaign", () => {
			renderCreate();

			expect(field("Nora eraman behar du?")).toHaveValue("");
			expect(field("Helbide laburra")).toHaveValue("m4k8tq");
			expect(screen.getByText("kode.eus/k/")).toBeInTheDocument();
			expect(field("Izenburua (aukerakoa)")).toHaveValue("");
			const campaign = screen.getByText("Kanpaina (aukerakoa)").closest("details");
			expect(campaign).not.toHaveAttribute("open");
			expect(field("Iturria")).toHaveAttribute("name", "utm_source");
			expect(field("Hedabidea")).toHaveAttribute("name", "utm_medium");
			expect(field("Kanpaina")).toHaveAttribute("name", "utm_campaign");
			expect(screen.getByRole("link", { name: "Ezeztatu" })).toHaveAttribute(
				"href",
				"/laburdurak",
			);
		});

		it("drops the https:// the field already shows from a pasted link, and keeps any other scheme", async () => {
			renderCreate();
			const user = userEvent.setup();
			const destination = field("Nora eraman behar du?");

			await user.click(destination);
			await user.paste("HTTPS://adibidea.eus/kontzertuak");
			expect(destination).toHaveValue("adibidea.eus/kontzertuak");

			await user.clear(destination);
			await user.paste("http://adibidea.eus");
			expect(destination).toHaveValue("http://adibidea.eus");
		});

		it("posts every field, and the code it proposed", async () => {
			const action = renderCreate();
			const user = userEvent.setup();

			await user.type(field("Nora eraman behar du?"), "adibidea.eus");
			await user.clear(field("Helbide laburra"));
			await user.type(field("Helbide laburra"), "udaberria");
			await post();

			const form = action.mock.calls[0]?.[1];
			expect(form?.get("destination")).toBe("adibidea.eus");
			expect(form?.get("code")).toBe("udaberria");
			expect(form?.get("proposed-code")).toBe("m4k8tq");
		});

		it.each<[CreateShortLinkInvalid, string, string]>([
			[
				{ field: "destination", reason: "loop" },
				"Nora eraman behar du?",
				"Hori KODE laburdura bat da dagoeneko. Itsatsi jatorrizko helbidea.",
			],
			[
				{ field: "destination", reason: "ip-address" },
				"Nora eraman behar du?",
				"IP helbideak ezin dira laburtu. Itsatsi webgune baten helbidea.",
			],
			[
				{ field: "destination", reason: "other-shortener" },
				"Nora eraman behar du?",
				"Hori beste laburtzaile baten esteka da. Itsatsi jatorrizko helbidea.",
			],
			[
				{ field: "destination", reason: "unsafe-destination" },
				"Nora eraman behar du?",
				"Ezin dugu helbide hori laburtu, gure sistemak webgune arriskutsu bat dela detektatu du. Akatsa dela uste baduzu, idatzi kaixo@kode.eus helbidera.",
			],
			[
				{ field: "code", reason: "code-taken" },
				"Helbide laburra",
				"Helbide labur hori hartuta dago. Aukeratu beste bat.",
			],
			[
				{ field: "code", reason: "too-short" },
				"Helbide laburra",
				"4 eta 30 karaktere artean izan behar ditu.",
			],
			[
				{ field: "code", reason: "bad-hyphen" },
				"Helbide laburra",
				"a-z, 0-9 eta marratxoak bakarrik, marratxorik ez hasieran edo amaieran.",
			],
			[
				{ field: "code", reason: "reserved" },
				"Helbide laburra",
				"Helbide amaiera hori ezin da erabili.",
			],
			[
				{ field: "title", reason: "title-too-long" },
				"Izenburua (aukerakoa)",
				"Izenburua luzeegia da: 100 karaktere gehienez.",
			],
			[
				{ field: "source", reason: "campaign-too-long" },
				"Iturria",
				"Luzeegia da: 100 karaktere gehienez.",
			],
		])("shows %o under its field, keeping what was typed", async (invalid, label, text) => {
			renderCreate(answering({ status: "invalid", values: TYPED, ...invalid }));

			await post();

			const input = field(label);
			expect(input).toHaveAttribute("aria-invalid", "true");
			expect(input).toHaveAccessibleDescription(text);
			expect(field("Nora eraman behar du?")).toHaveValue("kode.eus/k/abc234");
			expect(field("Helbide laburra")).toHaveValue("udaberria");
		});

		it("opens the campaign when one of its fields was refused", async () => {
			renderCreate(
				answering({
					status: "invalid",
					field: "medium",
					reason: "campaign-too-long",
					values: TYPED,
				}),
			);

			await post();

			expect(screen.getByText("Kanpaina (aukerakoa)").closest("details")).toHaveAttribute(
				"open",
			);
		});

		it.each([
			[
				"daily-limit",
				"Azken 24 orduetan 50 esteka sortu dituzu, gaurko gehienezkoa da. Saiatu berriro bihar.",
			],
			[
				"total-limit",
				"1.000 esteka dituzu, gehienezkoa da. Ezabatu baten bat esteka berri sortzeko.",
			],
		] as const)("says the %s was reached, keeping what was typed", async (reason, text) => {
			renderCreate(answering({ status: "limited", reason, values: TYPED }));

			await post();

			expect(await screen.findByRole("alert")).toHaveTextContent(text);
			expect(field("Nora eraman behar du?")).toHaveValue(TYPED.destination);
		});

		it("says a post from elsewhere was refused", async () => {
			renderCreate(answering({ status: "refused", values: TYPED }));

			await post();

			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Ezin izan dugu laburdura gorde. Kargatu orria eta saiatu berriro.",
			);
		});
	});

	describe("editing a link", () => {
		it("holds the link's details, with its campaign open, and no code field", () => {
			renderEdit();

			expect(field("Nora eraman behar du?")).toHaveValue("www.adibidea.eus/kontzertuak");
			expect(field("Izenburua (aukerakoa)")).toHaveValue("Udaberriko kontzertua");
			expect(field("Iturria")).toHaveValue("instagram");
			expect(screen.getByText("Kanpaina (aukerakoa)").closest("details")).toHaveAttribute(
				"open",
			);
			expect(
				screen.queryByRole("textbox", { name: "Helbide laburra" }),
			).not.toBeInTheDocument();
		});

		it("says that changing the destination changes where the short link and its QR code lead", () => {
			renderEdit();

			expect(
				screen.getByText(
					/kode\.eus\/k\/abc234 laburdurak eta bere QR kodeak helbidea berrira eramango dute/u,
				),
			).toBeInTheDocument();
		});

		it("posts the link's code with its details", async () => {
			const action = renderEdit();

			await userEvent.setup().click(screen.getByRole("button", { name: "Aldaketak gorde" }));

			const form = action.mock.calls[0]?.[1];
			expect(form?.get("code")).toBe("abc234");
			expect(form?.get("destination")).toBe("www.adibidea.eus/kontzertuak");
		});
	});
});
