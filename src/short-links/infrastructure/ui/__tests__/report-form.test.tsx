import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReportFormState } from "../../web/report-handler";
import { ReportForm } from "../report-form";

type Action = (previous: ReportFormState, form: FormData) => Promise<ReportFormState>;

const SITE_KEY = "the-site-key";
const TOKEN = "token-from-turnstile";

/** Turnstile's script as the page sees it once loaded: every widget it renders passes at once. */
function fakeTurnstile() {
	const rendered: HTMLElement[] = [];
	window.turnstile = {
		render: (container, options) => {
			rendered.push(container);
			options.callback?.(TOKEN);
			return `widget-${String(rendered.length)}`;
		},
		reset: () => {},
		remove: () => {},
	};
	return rendered;
}

/** An action that answers `status` with whatever was posted. */
function answering(status: ReportFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const text = (name: string) => {
			const value = form.get(name);
			return typeof value === "string" ? value : "";
		};
		return await Promise.resolve({
			status,
			address: text("address"),
			reason: text("reason"),
			description: text("description"),
		});
	});
}

const ADDRESS = "Esteka laburraren helbidea";

/** The fields of the form the action was last called with. */
function postedFields(action: ReturnType<typeof answering>): Record<string, FormDataEntryValue> {
	const form = action.mock.lastCall?.[1];
	if (form === undefined) {
		throw new Error("The action was never called");
	}
	return Object.fromEntries(form);
}

describe("ReportForm", () => {
	beforeEach(() => {
		fakeTurnstile();
	});

	afterEach(() => {
		delete window.turnstile;
	});

	it("asks for the address, a reason, an optional description and shows Turnstile", async () => {
		const rendered = fakeTurnstile();
		render(<ReportForm action={answering("idle")} siteKey={SITE_KEY} initialAddress="" />);

		expect(screen.getByRole("textbox", { name: ADDRESS })).toHaveValue("");
		expect(
			screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent),
		).toStrictEqual(["Iruzurra", "Software kaltegarria", "Spama", "Beste bat"]);
		expect(screen.getByRole("textbox", { name: /Azalpena/u })).toBeInTheDocument();
		expect(screen.getByText("(aukerakoa)")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Bidali salaketa" })).toBeInTheDocument();
		await vi.waitFor(() => {
			expect(rendered).toHaveLength(1);
		});
	});

	it("starts with the code a paused or blocked page passed", () => {
		render(
			<ReportForm
				action={answering("idle")}
				siteKey={SITE_KEY}
				initialAddress="gure-denda"
			/>,
		);

		expect(screen.getByRole("textbox", { name: ADDRESS })).toHaveValue("gure-denda");
	});

	it("posts the address, the reason, the description and the bot token", async () => {
		const action = answering("idle");
		const user = userEvent.setup();
		render(<ReportForm action={action} siteKey={SITE_KEY} initialAddress="" />);

		await user.type(screen.getByRole("textbox", { name: ADDRESS }), "kode.eus/k/gure-denda");
		await user.click(screen.getByRole("radio", { name: "Spama" }));
		await user.type(screen.getByRole("textbox", { name: /Azalpena/u }), "Spama bidaltzen du");
		await user.click(screen.getByRole("button", { name: "Bidali salaketa" }));

		await vi.waitFor(() => {
			expect(action).toHaveBeenCalledOnce();
		});
		expect(postedFields(action)).toStrictEqual({
			address: "kode.eus/k/gure-denda",
			reason: "spam",
			description: "Spama bidaltzen du",
			"cf-turnstile-response": TOKEN,
		});
	});

	it("thanks the reporter in place of the form", async () => {
		const user = userEvent.setup();
		render(
			<ReportForm
				action={answering("reported")}
				siteKey={SITE_KEY}
				initialAddress="gure-denda"
			/>,
		);

		await user.click(screen.getByRole("button", { name: "Bidali salaketa" }));

		expect(await screen.findByText("Eskerrik asko!")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Bidali salaketa" })).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Salatu beste esteka bat" })).toHaveAttribute(
			"href",
			"/salatu",
		);
	});

	it.each([
		["invalid-address", /Helbide hori ez da KODEren esteka labur bat/u],
		["description-too-long", /Azalpena luzeegia da/u],
		["invalid-reason", /Aukeratu salaketaren arrazoi bat/u],
		["bot-check-failed", /Ezin izan dugu egiaztatu pertsona bat zarela/u],
		["rate-limited", /Saiakera gehiegi/u],
		["refused", /Ezin izan dugu salaketa bidali/u],
	] as const)("says what is wrong on %s, and keeps what was typed", async (status, message) => {
		const user = userEvent.setup();
		render(<ReportForm action={answering(status)} siteKey={SITE_KEY} initialAddress="" />);
		await user.type(screen.getByRole("textbox", { name: ADDRESS }), "kode.eus/k/gure-denda");

		await user.click(screen.getByRole("button", { name: "Bidali salaketa" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(message);
		expect(screen.getByRole("textbox", { name: ADDRESS })).toHaveValue("kode.eus/k/gure-denda");
	});
});
