import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import QrCodes, { generateMetadata } from "../page";

describe("the QR kodeak page", () => {
	it("says QR codes you can change are coming soon", () => {
		render(<QrCodes />);

		expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("QR kodeak");
		expect(screen.getByText("laster")).toBeInTheDocument();
		expect(screen.getByRole("region", { name: "QR kode dinamikoak" })).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("sends a person who needs a QR code today to the free generator", () => {
		render(<QrCodes />);

		expect(screen.getByRole("link", { name: "Joan QR sortzailera" })).toHaveAttribute(
			"href",
			"https://kode.eus/qr-sortzailea",
		);
	});

	it("is titled for its section, and asks not to be indexed", () => {
		expect(generateMetadata().title).toBe("QR kodeak");
		expect(generateMetadata().robots).toEqual({ index: false });
	});
});
