import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FormAction } from "../../web/link-list-handlers";
import type { ShortLinkFormAnswer } from "../../web/link-page-handlers";
import { ShortLinkForm } from "../short-link-form";

describe("ShortLinkForm's buttons", () => {
	it("takes its submit label and its cancel button from the page that asks for them", () => {
		const action = vi.fn<FormAction<ShortLinkFormAnswer>>();
		render(
			<ShortLinkForm
				mode="create"
				action={action}
				proposedCode="m4k8tq"
				submitLabel="Jarraitu diseinura"
				cancelHref="/qr-kodeak"
				cancelLabel="Utzi"
			/>,
		);

		expect(screen.getByRole("button", { name: "Jarraitu diseinura" })).toBeVisible();
		expect(screen.queryByRole("button", { name: "Sortu laburdura" })).not.toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Utzi" })).toHaveAttribute("href", "/qr-kodeak");
	});
});
