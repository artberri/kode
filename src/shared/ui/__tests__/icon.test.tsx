import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Icon } from "../icon";

function strokeOf(element: HTMLElement): string | null {
	return element.querySelector("svg")?.getAttribute("stroke-width") ?? null;
}

describe("Icon", () => {
	it("draws at 2.4px, and a brand icon at 2px as Tabler does", () => {
		expect(strokeOf(render(<Icon name="share" />).container)).toBe("2.4");
		expect(strokeOf(render(<Icon name="brand-instagram" />).container)).toBe("2");
		expect(strokeOf(render(<Icon name="brand-x" strokeWidth={3} />).container)).toBe("3");
	});

	it("is hidden next to text, and named on its own", () => {
		const { getByRole, container } = render(
			<>
				<Icon name="pin" />
				<Icon name="brand-mastodon" label="Mastodon" />
			</>,
		);
		expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
		expect(getByRole("img", { name: "Mastodon" })).toBeInTheDocument();
	});
});
