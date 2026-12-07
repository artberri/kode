import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AccountMenu, AccountMenuButton, AccountMenuLink } from "../account-menu";

function renderMenu() {
	return render(
		<>
			<AccountMenu email="izena@adibidea.eus">
				<AccountMenuLink href="/ezarpenak" icon="settings">
					Ezarpenak
				</AccountMenuLink>
				<form method="post" action="/amaitu-saioa">
					<AccountMenuButton type="submit" icon="logout">
						Amaitu saioa
					</AccountMenuButton>
				</form>
			</AccountMenu>
			<p>Kanpoan</p>
		</>,
	);
}

describe("AccountMenu", () => {
	it("starts closed, behind a button that names the account", () => {
		renderMenu();

		const button = screen.getByRole("button", {
			name: /Kontuaren menua.*izena@adibidea\.eus/u,
		});
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByRole("link", { name: "Ezarpenak" })).not.toBeInTheDocument();
	});

	it("opens to show the email, its links and the sign-out button", async () => {
		const user = userEvent.setup();
		renderMenu();

		const button = screen.getByRole("button", { name: /Kontuaren menua/u });
		await user.click(button);

		expect(button).toHaveAttribute("aria-expanded", "true");
		const menu = screen.getByText("Saioa hasita honekin:").closest("div");
		expect(menu).toHaveAttribute("id", button.getAttribute("aria-controls"));
		expect(menu).toBeVisible();
		expect(menu).toHaveTextContent("Saioa hasita honekin:");
		expect(menu).toHaveTextContent("izena@adibidea.eus");
		expect(screen.getByRole("link", { name: "Ezarpenak" })).toHaveAttribute(
			"href",
			"/ezarpenak",
		);
		const signOut = screen.getByRole("button", { name: "Amaitu saioa" });
		expect(signOut).toHaveAttribute("type", "submit");
		expect(signOut.closest("form")).toHaveAttribute("method", "post");
	});

	it("closes with Escape and gives the focus back to its button", async () => {
		const user = userEvent.setup();
		renderMenu();

		const button = screen.getByRole("button", { name: /Kontuaren menua/u });
		await user.click(button);
		await user.tab();
		await user.keyboard("{Escape}");

		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).toHaveFocus();
		expect(screen.queryByRole("link", { name: "Ezarpenak" })).not.toBeInTheDocument();
	});

	it("closes on a click outside it", async () => {
		const user = userEvent.setup();
		renderMenu();

		const button = screen.getByRole("button", { name: /Kontuaren menua/u });
		await user.click(button);
		await user.click(screen.getByText("Kanpoan"));

		expect(button).toHaveAttribute("aria-expanded", "false");
	});

	// Below `lg` the open menu dims the page behind a backdrop that covers everything, its own
	// button too, and a phone has no Escape key: a tap on the backdrop must close it.
	it("closes on a tap on the dimmed page behind it", async () => {
		const user = userEvent.setup();
		renderMenu();

		const button = screen.getByRole("button", { name: /Kontuaren menua/u });
		await user.click(button);
		await user.click(screen.getByTestId("account-menu-backdrop"));

		expect(button).toHaveAttribute("aria-expanded", "false");
	});
});
