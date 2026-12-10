"use client";

import { useEffect, useRef, useState } from "react";

import type { BotToken } from "./bot-token";

// Turnstile's widget, rendered explicitly so React decides when it comes and goes
// (docs/decisions/0026-turnstile-bot-check.md). Only the pages with a bot check (the
// sign-up and sign-in pages, and /salatu) allow its origin in their Content Security Policy.

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileOptions {
	readonly sitekey: string;
	readonly theme?: "auto" | "light" | "dark";
	readonly size?: "normal" | "flexible" | "compact";
	readonly appearance?: "always" | "execute" | "interaction-only";
	readonly "response-field"?: boolean;
	readonly callback?: (token: string) => void;
	readonly "expired-callback"?: () => void;
	readonly "error-callback"?: () => void;
	readonly "before-interactive-callback"?: () => void;
	readonly "after-interactive-callback"?: () => void;
}

/** The part of Turnstile's `window.turnstile` the widget uses. */
export interface Turnstile {
	render(container: HTMLElement, options: TurnstileOptions): string | undefined;
	reset(widgetId: string): void;
	remove(widgetId: string): void;
}

declare global {
	interface Window {
		turnstile?: Turnstile;
	}
}

let loading: Promise<Turnstile> | undefined;

/** Turnstile's script, loaded once per page, the first time a widget needs it. */
async function loadTurnstile(): Promise<Turnstile> {
	if (window.turnstile !== undefined) {
		return window.turnstile;
	}
	loading ??= new Promise<Turnstile>((resolve, reject) => {
		const script = document.createElement("script");
		script.src = SCRIPT_URL;
		script.async = true;
		script.addEventListener("load", () => {
			if (window.turnstile === undefined) {
				reject(new Error("Turnstile's script loaded without window.turnstile"));
			} else {
				resolve(window.turnstile);
			}
		});
		script.addEventListener("error", () => {
			reject(new Error("Turnstile's script didn't load"));
		});
		// oxlint-disable-next-line unicorn/prefer-dom-node-append -- cloudflare-env.d.ts merges the Workers HTMLRewriter `Element.append(content)` into the DOM's Element, so `append(node)` doesn't type-check
		document.head.appendChild(script);
	}).catch((error: unknown) => {
		// A later widget tries again.
		loading = undefined;
		throw error;
	});
	return await loading;
}

/**
 * How the widget runs: unseen until Cloudflare asks for a click, its token handed to `token`
 * rather than to a hidden field, and `onShown` told when Cloudflare shows its box. The box stays
 * after the click, saying it passed, so nothing tells the widget it is gone: a reset hides it.
 */
function widgetOptions(siteKey: string, token: BotToken, onShown: () => void): TurnstileOptions {
	return {
		sitekey: siteKey,
		theme: "light",
		size: "flexible",
		appearance: "interaction-only",
		"response-field": false,
		callback: (value) => {
			token.set(value);
		},
		"expired-callback": () => {
			token.clear();
		},
		"error-callback": () => {
			token.clear();
		},
		"before-interactive-callback": onShown,
	};
}

export interface TurnstileWidgetProps {
	/** The widget's site key, `TURNSTILE_SITE_KEY`. */
	readonly siteKey: string;
	/** Where the widget puts each token it gets, for the form to post. */
	readonly token: BotToken;
	/** Any value that changes when the form gets an answer, so the widget gives a fresh token. */
	readonly resetOn: unknown;
}

/**
 * Turnstile's challenge, inside the form it guards. It runs unseen, and shows Cloudflare's box only
 * when Cloudflare asks the person to click; until then it takes no room in the form. Each token it
 * gets goes to `token`, which the form posts. A token works once, so every answer the form gets
 * resets it. When the script can't load, the form posts no token and the server's answer asks to
 * try again.
 */
export function TurnstileWidget({ siteKey, token, resetOn }: TurnstileWidgetProps) {
	const [shown, setShown] = useState(false);
	const container = useRef<HTMLDivElement>(null);
	const widget = useRef<{ turnstile: Turnstile; id: string } | undefined>(undefined);

	useEffect(() => {
		let gone = false;
		async function show(): Promise<void> {
			const turnstile = await loadTurnstile();
			if (gone || container.current === null) {
				return;
			}
			const id = turnstile.render(
				container.current,
				widgetOptions(siteKey, token, () => {
					setShown(true);
				}),
			);
			if (id !== undefined) {
				widget.current = { turnstile, id };
			}
		}
		show().catch(() => {
			// Nothing to show: the post without a token gets the server's answer.
		});
		return () => {
			gone = true;
			if (widget.current !== undefined) {
				widget.current.turnstile.remove(widget.current.id);
				widget.current = undefined;
			}
		};
	}, [siteKey, token]);

	const answered = useRef(resetOn);
	useEffect(() => {
		if (answered.current === resetOn) {
			return;
		}
		answered.current = resetOn;
		token.clear();
		setShown(false);
		if (widget.current !== undefined) {
			widget.current.turnstile.reset(widget.current.id);
		}
	}, [resetOn, token]);

	// Unseen, it cancels the form's gap above it, so the form looks as it would without it.
	return <div ref={container} className={shown ? undefined : "-mt-space-6"} />;
}
