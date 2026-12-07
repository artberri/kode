import { describe, expect, it } from "vitest";

import { contactSheet, displayWidth, groupShots } from "./contact-sheet.mts";

const shots = [
	{ name: "sign-in, refused", width: 1280, file: "01-sign-in-refused-1280.png" },
	{ name: "sign-in, refused", width: 390, file: "01-sign-in-refused-390.png" },
	{ name: "code page", width: 390, file: "02-code-page-390.png" },
];

describe("contactSheet", () => {
	it("groups the shots by state, in the order they were taken, narrowest first", () => {
		expect(
			groupShots(shots).map(([name, group]) => [name, group.map((shot) => shot.width)]),
		).toStrictEqual([
			["sign-in, refused", [390, 1280]],
			["code page", [390]],
		]);
	});

	it("links every shot to its full-size file", () => {
		const html = contactSheet(shots, { title: "Run", target: "dev", errors: [] });

		for (const { file } of shots) {
			expect(html).toContain(`<a href="${file}"><img src="${file}"`);
		}
		expect(html).toContain("No console errors");
	});

	it("shows a phone at its real width and a desktop at half, so both read at a glance", () => {
		expect([displayWidth(390), displayWidth(1280)]).toStrictEqual([390, 640]);
	});

	it("lists what went wrong in the page, escaped", () => {
		const html = contactSheet(shots, {
			title: "Run",
			target: "preview",
			errors: ["Refused to load the script '<https://evil.example>'"],
		});

		expect(html).toContain("1 console errors or uncaught exceptions");
		expect(html).toContain("&lt;https://evil.example&gt;");
		expect(html).not.toContain("<https://evil.example>");
	});
});
