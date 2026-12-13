"use client";

import { type RefObject, useEffect } from "react";

/**
 * Lets an open `<details>` close the way a menu does, once JavaScript runs: Escape closes it and
 * returns focus to its `<summary>`, and a press anywhere outside it closes it, as does a press on
 * an element inside it marked `data-dismiss`, such as a scrim over the page. Without
 * JavaScript, its summary still opens and closes it.
 */
export function useDismissableDetails(ref: RefObject<HTMLDetailsElement | null>): void {
	useEffect(() => {
		const details = ref.current;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && details?.open === true) {
				details.open = false;
				details.querySelector("summary")?.focus();
			}
		};
		const onPointerDown = (event: PointerEvent) => {
			if (
				details?.open === true &&
				event.target instanceof Node &&
				(!details.contains(event.target) ||
					(event.target instanceof Element &&
						event.target.closest("[data-dismiss]") !== null))
			) {
				details.open = false;
			}
		};
		details?.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", onPointerDown);
		return () => {
			details?.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", onPointerDown);
		};
	}, [ref]);
}
