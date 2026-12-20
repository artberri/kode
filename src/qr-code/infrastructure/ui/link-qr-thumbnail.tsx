"use client";

import { useMemo, useSyncExternalStore } from "react";

import { Icon } from "@/shared/ui/icon";

import { designQrCode } from "../../application/design-qr-code";
import { linkQrPayload } from "../../domain/link-qr-payload";
import { defaultDesign, type QrDesign } from "../../domain/qr-design";
import { BROWSER_ADAPTERS } from "./browser-adapters";

export interface LinkQrThumbnailProps {
	/** The link's code. */
	readonly code: string;
	/** Where the thumbnail leads: the link's QR kodea tab. */
	readonly href: string;
	/** The thumbnail's accessible name. */
	readonly label: string;
	/** The side in px: 76 on a card, 96 in a link's header. */
	readonly size?: 76 | 96;
	/** The link's saved design; the default design while undefined. */
	readonly design?: QrDesign | undefined;
}

/** A link's code as inline SVG, without its frame, or "" if it can't be drawn. */
function drawnCode(code: string, design: QrDesign | undefined): string {
	const result = designQrCode(
		{
			content: { type: "payload", payload: linkQrPayload(code), mode: "alphanumeric" },
			design: { ...(design ?? defaultDesign("")), frame: "none" },
		},
		{ encoder: BROWSER_ADAPTERS.encoder },
	);
	return result.status === "ready" ? result.svg : "";
}

const noop = (): void => {};
const subscribeNever = (): (() => void) => noop;
const isBrowser = (): boolean => true;
const isServer = (): boolean => false;

/**
 * A link's QR code as a thumbnail that opens its QR kodea tab. The server renders only a still
 * grey QR outline of the same size, so the page doesn't jump and spends no CPU on drawing; the
 * browser then draws the code in its saved design, or the default one.
 */
export function LinkQrThumbnail({ code, href, label, size = 76, design }: LinkQrThumbnailProps) {
	const inBrowser = useSyncExternalStore(subscribeNever, isBrowser, isServer);
	const svg = useMemo(
		() => (inBrowser ? drawnCode(code, design) : ""),
		[inBrowser, code, design],
	);
	const markup = useMemo(() => ({ __html: svg }), [svg]);
	return (
		<a
			href={href}
			aria-label={label}
			className={`flex flex-none items-center justify-center overflow-hidden rounded-[16px] border-firm border-ink bg-surface-raised text-line-strong no-underline hover:text-violet focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet ${size === 96 ? "size-24" : "size-[76px]"}`}
		>
			{svg === "" ? (
				<Icon name="qr-code" size={size === 96 ? 40 : 30} />
			) : (
				<span
					aria-hidden="true"
					className="block size-full [&>svg]:block [&>svg]:size-full"
					dangerouslySetInnerHTML={markup}
				/>
			)}
		</a>
	);
}
