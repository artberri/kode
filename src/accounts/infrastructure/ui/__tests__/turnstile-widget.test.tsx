import { render } from "@testing-library/react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BotToken } from "../bot-token";
import { type Turnstile, TurnstileWidget } from "../turnstile-widget";

type Options = Parameters<Turnstile["render"]>[1];

/** Turnstile's script as the page sees it once loaded, keeping the options of each widget. */
function fakeTurnstile() {
	const rendered: Options[] = [];
	window.turnstile = {
		render: (_container, options) => {
			rendered.push(options);
			return `widget-${String(rendered.length)}`;
		},
		reset: () => {},
		remove: () => {},
	};
	return rendered;
}

describe("TurnstileWidget", () => {
	afterEach(() => {
		delete window.turnstile;
	});

	it("takes no room until Cloudflare asks for a click, and keeps its room after it until the form's next answer", async () => {
		const rendered = fakeTurnstile();
		const token = new BotToken();
		const { container, rerender } = render(
			<TurnstileWidget siteKey="the-site-key" token={token} resetOn="idle" />,
		);
		await vi.waitFor(() => {
			expect(rendered).toHaveLength(1);
		});
		const widget = container.firstElementChild;
		expect(widget).toHaveClass("-mt-space-6");

		act(() => {
			rendered[0]?.["before-interactive-callback"]?.();
		});
		expect(widget).not.toHaveClass("-mt-space-6");

		// Cloudflare keeps showing its box, saying the check passed.
		act(() => {
			rendered[0]?.["after-interactive-callback"]?.();
		});
		expect(widget).not.toHaveClass("-mt-space-6");

		rerender(<TurnstileWidget siteKey="the-site-key" token={token} resetOn="answered" />);
		expect(widget).toHaveClass("-mt-space-6");
	});
});
