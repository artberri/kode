import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SignOutForm } from "../sign-out-form";

describe("SignOutForm", () => {
	it.each(["button", "menu-item"] as const)(
		"signs out with a button that posts to /amaitu-saioa, never a link (%s)",
		(appearance) => {
			render(<SignOutForm appearance={appearance} />);

			const button = screen.getByRole("button", { name: "Amaitu saioa" });
			expect(button).toHaveAttribute("type", "submit");
			const form = button.closest("form");
			expect(form).toHaveAttribute("method", "post");
			expect(form).toHaveAttribute("action", "/amaitu-saioa");
			expect(screen.queryByRole("link")).not.toBeInTheDocument();
		},
	);
});
