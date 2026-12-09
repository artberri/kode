import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SubmitEvent } from "react";
import { describe, expect, it, vi } from "vitest";

import { Button } from "../button";

describe("Button", () => {
	it("is a button that acts on click", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		render(
			<Button icon="download" onClick={onClick}>
				Deskargatu PNG
			</Button>,
		);

		await user.click(screen.getByRole("button", { name: "Deskargatu PNG" }));

		expect(onClick).toHaveBeenCalledOnce();
		expect(screen.getByRole("button")).toHaveAttribute("type", "button");
	});

	it("can't be clicked while disabled", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn<() => void>();
		render(
			<Button disabled onClick={onClick}>
				Deskargatu PNG
			</Button>,
		);

		await user.click(screen.getByRole("button", { name: "Deskargatu PNG" }));

		expect(screen.getByRole("button")).toBeDisabled();
		expect(onClick).not.toHaveBeenCalled();
	});

	it("while pending, keeps its name, says it is busy and posts nothing more", async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn<(event: SubmitEvent<HTMLFormElement>) => void>((event) => {
			event.preventDefault();
		});
		render(
			<form onSubmit={onSubmit}>
				<Button type="submit" icon="download" pending>
					Hasi saioa
				</Button>
			</form>,
		);

		const button = screen.getByRole("button", { name: "Hasi saioa" });
		await user.click(button);

		expect(button).toHaveAttribute("aria-disabled", "true");
		expect(button).toBeEnabled();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("is a link with href", () => {
		render(<Button href="#sortzailea">Hasi orain</Button>);

		expect(screen.getByRole("link", { name: "Hasi orain" })).toHaveAttribute(
			"href",
			"#sortzailea",
		);
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});
