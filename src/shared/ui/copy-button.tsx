"use client";

import { useCallback, useEffect, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";

import { Icon } from "./icon";

/** How long the button reads "Kopiatuta" after a copy. */
const COPIED_MS = 2000;

/** Whether the text reached the clipboard: a copy the browser refuses leaves the button as it was. */
async function writeToClipboard(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export interface CopyButtonProps {
	/** What goes to the clipboard. */
	readonly text: string;
	/**
	 * The button's accessible name, when several on a page read "Kopiatu": it must start with
	 * "Kopiatu", the visible words, as in "Kopiatu kode.eus/k/abc234".
	 */
	readonly name?: string;
	readonly className?: string;
}

const BUTTON =
	"inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-2 rounded-pill " +
	"border-firm border-ink bg-ink px-[18px] text-[15px] font-bold text-on-ink " +
	"transition-transform duration-[120ms] hover:-translate-y-px active:translate-y-px " +
	"motion-reduce:transition-none motion-reduce:transform-none " +
	"focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet";

/**
 * An ink button that copies a text, such as a short link's address: it reads "Kopiatuta" with a
 * check for two seconds, which a status line says to screen readers, and focus stays on it. It
 * needs JavaScript, as the clipboard does.
 */
export function CopyButton({ text, name, className }: CopyButtonProps) {
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		const timer = copied
			? setTimeout(() => {
					setCopied(false);
				}, COPIED_MS)
			: undefined;
		return () => {
			clearTimeout(timer);
		};
	}, [copied]);
	const copy = useCallback(() => {
		void writeToClipboard(text).then(setCopied);
	}, [text]);
	return (
		<>
			<button
				type="button"
				aria-label={name}
				onClick={copy}
				className={[BUTTON, className].filter(Boolean).join(" ")}
			>
				<Icon name={copied ? "check" : "copy"} size={18} />
				{copied ? m.shared_copy_button_copied() : m.shared_copy_button_copy()}
			</button>
			<output className="sr-only">{copied ? m.shared_copy_button_copied() : ""}</output>
		</>
	);
}
