import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useFullPageRedirect } from "../use-full-page-redirect";

/** Where a full page load would go, in a test that stays on its page. */
function stay(_url: string | URL): void {
	// The page stays where it is.
}

/** The browser showing the page again: from its back/forward cache when `persisted`. */
function pageShow(persisted: boolean): void {
	const event = new Event("pageshow");
	Object.defineProperty(event, "persisted", { value: persisted });
	act(() => {
		window.dispatchEvent(event);
	});
}

const IDLE = { status: "idle" };

let assign: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	assign = vi.spyOn(window.location, "assign").mockImplementation(stay);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe("useFullPageRedirect", () => {
	it("stays put, and isn't leaving, for an answer with no page", () => {
		const { result } = renderHook(() => useFullPageRedirect(IDLE));

		expect(result.current).toBe(false);
		expect(assign).not.toHaveBeenCalled();
	});

	it("loads the page an answer names, and is leaving until it shows", () => {
		const { result } = renderHook(() =>
			useFullPageRedirect({ status: "created", redirectTo: "/laburdurak/abc234" }),
		);

		expect(assign).toHaveBeenCalledWith("/laburdurak/abc234");
		expect(result.current).toBe(true);
	});

	it("is no longer leaving when Back brings the page back from the browser's cache", () => {
		const answer = { status: "created", redirectTo: "/laburdurak/abc234" };
		const { result } = renderHook(() => useFullPageRedirect(answer));

		pageShow(false);
		expect(result.current).toBe(true);

		pageShow(true);
		expect(result.current).toBe(false);
	});

	it("loads the page again for a new answer that names it, after coming back", () => {
		const { result, rerender } = renderHook((state: object) => useFullPageRedirect(state), {
			initialProps: { status: "created", redirectTo: "/laburdurak/abc234" },
		});
		pageShow(true);

		rerender({ status: "created", redirectTo: "/laburdurak/abc234" });

		expect(assign).toHaveBeenCalledTimes(2);
		expect(result.current).toBe(true);
	});
});
