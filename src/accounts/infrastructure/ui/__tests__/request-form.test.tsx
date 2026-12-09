import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Redirect, RequestFormState } from "../../web/sign-in-handlers";
import { RequestForm } from "../request-form";

type Action = (
	previous: RequestFormState | Redirect<"sent">,
	form: FormData,
) => Promise<RequestFormState | Redirect<"sent">>;

const SITE_KEY = "the-site-key";
const TOKEN = "token-from-turnstile";

/**
 * Turnstile's script as the page sees it once loaded: rendering puts the hidden field with its token
 * in the container, as the real widget does, and every widget it renders and resets is kept.
 */
function fakeTurnstile({ passAtOnce = true } = {}) {
	const rendered: {
		container: HTMLElement;
		options: Parameters<NonNullable<typeof window.turnstile>["render"]>[1];
	}[] = [];
	const resets: string[] = [];
	window.turnstile = {
		render: (container, options) => {
			rendered.push({ container, options });
			if (passAtOnce) options.callback?.(TOKEN);
			return `widget-${String(rendered.length)}`;
		},
		reset: (widgetId) => {
			resets.push(widgetId);
			if (passAtOnce) {
				for (const { options } of rendered) options.callback?.(TOKEN);
			}
		},
		remove: () => {},
	};
	/** The challenge passing, as Turnstile reports it to the widget it rendered. */
	const pass = () => {
		for (const { options } of rendered) options.callback?.(TOKEN);
	};
	return { rendered, resets, pass };
}

/** An action that answers `status` with whatever address was posted. */
function answering(status: RequestFormState["status"]) {
	return vi.fn<Action>(async (_previous, form) => {
		const value = form.get("email");
		return await Promise.resolve({ status, email: typeof value === "string" ? value : "" });
	});
}

async function typeAndPost(email: string, kind: "sign-up" | "sign-in") {
	const user = userEvent.setup();
	await user.type(screen.getByRole("textbox", { name: "Helbide elektronikoa" }), email);
	await user.click(
		screen.getByRole("button", { name: kind === "sign-up" ? "Sortu kontua" : "Hasi saioa" }),
	);
}

const SITE_HOME = "https://kode.eus/";
const TERMS_LABEL = "Erabilera-baldintzak onartzen ditut, eta pribatutasun-politika irakurri dut.";

/** The form of `kind`, posting to `action`. */
function renderForm(kind: "sign-up" | "sign-in", action: Action) {
	return render(
		kind === "sign-up" ? (
			<RequestForm kind="sign-up" action={action} siteKey={SITE_KEY} siteHome={SITE_HOME} />
		) : (
			<RequestForm kind="sign-in" action={action} siteKey={SITE_KEY} />
		),
	);
}

/** Renders the form and posts `email` with it, with the terms ticked on the sign-up form. */
async function submit(email: string, kind: "sign-up" | "sign-in", action: Action) {
	renderForm(kind, action);
	if (kind === "sign-up") {
		await userEvent.setup().click(screen.getByRole("checkbox", { name: TERMS_LABEL }));
	}
	await typeAndPost(email, kind);
}

describe("RequestForm", () => {
	let turnstile: ReturnType<typeof fakeTurnstile>;

	beforeEach(() => {
		turnstile = fakeTurnstile();
	});

	afterEach(() => {
		vi.restoreAllMocks();
		delete window.turnstile;
	});

	it("shows Turnstile's widget in the form, with the page's site key", async () => {
		renderForm("sign-up", answering("idle"));

		await vi.waitFor(() => {
			expect(turnstile.rendered).toHaveLength(1);
		});
		const [widget] = turnstile.rendered;
		expect(widget?.options).toMatchObject({
			sitekey: SITE_KEY,
			appearance: "interaction-only",
		});
		expect(widget?.container.closest("form")).toBe(
			screen.getByRole("button", { name: "Sortu kontua" }).closest("form"),
		);
	});

	it("posts the widget's token with the address", async () => {
		const action = answering("idle");

		await submit("ane@kode.eus", "sign-in", action);

		await vi.waitFor(() => {
			expect(action).toHaveBeenCalledOnce();
		});
		expect(action.mock.lastCall?.[1].get("cf-turnstile-response")).toBe(TOKEN);
	});

	it("waits for a challenge still running before it posts", async () => {
		turnstile = fakeTurnstile({ passAtOnce: false });
		const action = answering("idle");
		renderForm("sign-up", action);
		await vi.waitFor(() => {
			expect(turnstile.rendered).toHaveLength(1);
		});

		await typeAndPost("ane@kode.eus", "sign-up");
		expect(action).not.toHaveBeenCalled();
		turnstile.pass();

		await vi.waitFor(() => {
			expect(action.mock.lastCall?.[1].get("cf-turnstile-response")).toBe(TOKEN);
		});
	});

	it("says the bot check failed and asks to try again, announced, with a fresh challenge", async () => {
		await submit("ane@kode.eus", "sign-up", answering("bot-check-failed"));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Ezin izan dugu egiaztatu pertsona bat zarela. Saiatu berriro.",
		);
		expect(turnstile.resets).toStrictEqual(["widget-1"]);
		expect(screen.getByRole("textbox", { name: "Helbide elektronikoa" })).toHaveValue(
			"ane@kode.eus",
		);
	});

	it("asks for an email address, which phones and password managers recognise", () => {
		renderForm("sign-up", answering("idle"));

		const field = screen.getByRole("textbox", { name: "Helbide elektronikoa" });
		expect(field).toHaveAttribute("type", "email");
		expect(field).toHaveAttribute("autocomplete", "email");
		expect(field).toHaveAttribute("placeholder", "izena@adibidea.eus");
	});

	it.each([
		["sign-up", "Sortu kontua"],
		["sign-in", "Hasi saioa"],
	] as const)("%s: posts the address with the %s button", async (kind, button) => {
		const user = userEvent.setup();
		const action = answering("idle");
		renderForm(kind, action);

		await user.type(
			screen.getByRole("textbox", { name: "Helbide elektronikoa" }),
			"ane@kode.eus",
		);
		await user.click(screen.getByRole("button", { name: button }));

		expect(action.mock.lastCall?.[1].get("email")).toBe("ane@kode.eus");
	});

	it.each(["ane@kode", "ane@kodé.eus"])(
		"says %s is not a valid address, in Basque, announced and tied to the field",
		async (email) => {
			await submit(email, "sign-up", answering("invalid-email"));

			const field = screen.getByRole("textbox", { name: "Helbide elektronikoa" });
			const error = "Helbide hori ez da baliozkoa. Adibidez: izena@adibidea.eus";
			expect(await screen.findByRole("alert")).toHaveTextContent(error);
			expect(field).toHaveAccessibleDescription(error);
			expect(field).toBeInvalid();
			expect(field).toHaveValue(email);
		},
	);

	it("says the email couldn't be sent and asks to try later, announced", async () => {
		await submit("ane@kode.eus", "sign-in", answering("send-failed"));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Ezin izan dugu mezua bidali. Saiatu berriro minutu batzuk barru.",
		);
		expect(screen.getByRole("textbox", { name: "Helbide elektronikoa" })).toBeValid();
	});

	it.each(["sign-up", "sign-in"] as const)(
		"%s: says there were too many attempts and to try later, announced, keeping the address",
		async (kind) => {
			await submit("ane@kode.eus", kind, answering("rate-limited"));

			expect(await screen.findByRole("alert")).toHaveTextContent(
				"Saiakera gehiegi. Saiatu berriro geroago.",
			);
			expect(screen.getByRole("textbox", { name: "Helbide elektronikoa" })).toHaveValue(
				"ane@kode.eus",
			);
		},
	);

	it("goes to the page the action names with a full page load, so the app host's routing applies", async () => {
		const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
		const action = vi.fn<Action>(
			async () => await Promise.resolve({ status: "sent", redirectTo: "/hasi-saioa/kodea" }),
		);

		await submit("ane@kode.eus", "sign-up", action);

		await vi.waitFor(() => {
			expect(assign).toHaveBeenCalledWith("/hasi-saioa/kodea");
		});
	});

	it("leaves the browser's own validation to the server's Basque messages", () => {
		renderForm("sign-in", answering("idle"));

		expect(screen.getByRole("button", { name: "Hasi saioa" }).closest("form")).toHaveAttribute(
			"novalidate",
		);
	});

	it("sign-up: asks to accept the terms, unticked and required, linking both pages on the site", () => {
		renderForm("sign-up", answering("idle"));

		const box = screen.getByRole("checkbox", { name: TERMS_LABEL });
		expect(box).not.toBeChecked();
		expect(box).toBeRequired();
		expect(screen.getByRole("link", { name: "Erabilera-baldintzak" })).toHaveAttribute(
			"href",
			"https://kode.eus/baldintzak",
		);
		expect(screen.getByRole("link", { name: "pribatutasun-politika" })).toHaveAttribute(
			"href",
			"https://kode.eus/pribatutasuna",
		);
	});

	it("sign-up: posts the ticked box with the address", async () => {
		const action = answering("idle");

		await submit("ane@kode.eus", "sign-up", action);

		await vi.waitFor(() => {
			expect(action.mock.lastCall?.[1].get("terms")).toBe("on");
		});
	});

	it("sign-up: says the terms must be accepted, announced and tied to the box, keeping the address", async () => {
		const action = answering("terms-not-accepted");
		renderForm("sign-up", action);

		await typeAndPost("ane@kode.eus", "sign-up");

		const error = "Kontua sortzeko, erabilera-baldintzak onartu behar dituzu.";
		expect(await screen.findByRole("alert")).toHaveTextContent(error);
		expect(action.mock.lastCall?.[1].has("terms")).toBe(false);
		const box = screen.getByRole("checkbox", { name: TERMS_LABEL });
		expect(box).toHaveAccessibleDescription(error);
		expect(box).toBeInvalid();
		expect(screen.getByRole("textbox", { name: "Helbide elektronikoa" })).toHaveValue(
			"ane@kode.eus",
		);
	});

	it("sign-up: keeps the box ticked when the post fails for another reason", async () => {
		await submit("ane@kode.eus", "sign-up", answering("send-failed"));

		await screen.findByRole("alert");
		expect(screen.getByRole("checkbox", { name: TERMS_LABEL })).toBeChecked();
	});

	it("sign-in: asks for no terms", () => {
		renderForm("sign-in", answering("idle"));

		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
	});
});
