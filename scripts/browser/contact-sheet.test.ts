import { describe, expect, it } from "vitest";

import { contactSheet, displayWidth, groupShots } from "./contact-sheet.mts";

const shots = [
	{ name: "sign-in, refused", step: 1, width: 1280, file: "01-sign-in-refused-1280.png" },
	{ name: "sign-in, refused", step: 1, width: 390, file: "01-sign-in-refused-390.png" },
	{ name: "code page", step: 2, width: 390, file: "02-code-page-390.png" },
];

describe("groupShots", () => {
	it("groups the shots by state, in the order they were taken, narrowest first", () => {
		expect(
			groupShots(shots).map(([name, group]) => [name, group.map((shot) => shot.width)]),
		).toStrictEqual([
			["sign-in, refused", [390, 1280]],
			["code page", [390]],
		]);
	});

	it("keeps two shots with the same name as two states", () => {
		const again = [
			{ name: "form", step: 1, width: 390, file: "01-form-390.png" },
			{ name: "form", step: 2, width: 390, file: "02-form-390.png" },
		];

		expect(
			groupShots(again).map(([name, group]) => [name, group.map((shot) => shot.file)]),
		).toStrictEqual([
			["form", ["01-form-390.png"]],
			["form", ["02-form-390.png"]],
		]);
	});
});

describe("displayWidth", () => {
	it("shows a phone at its real width and a desktop at half, so both read at a glance", () => {
		expect([displayWidth(390), displayWidth(1280)]).toStrictEqual([390, 640]);
	});
});

/** The page for the shots above, with the errors given. */
function sheet(errors: readonly string[] = [], devToolsErrors = 0): string {
	return contactSheet(shots, { title: "Run", target: "dev", errors, devToolsErrors });
}

describe("contactSheet", () => {
	it("links every shot to its full-size file", () => {
		const html = sheet();

		for (const { file } of shots) {
			expect(html).toContain(`<a href="${file}"><img src="${file}"`);
		}
		expect(html).toContain("No console errors");
	});

	it("lists what went wrong in the page, escaped", () => {
		const html = contactSheet(shots, {
			title: "Run",
			target: "preview",
			errors: ["Refused to load the script '<https://evil.example>'"],
			devToolsErrors: 0,
		});

		expect(html).toContain("1 console errors or uncaught exceptions from the app");
		expect(html).toContain("&lt;https://evil.example&gt;");
		expect(html).not.toContain("<https://evil.example>");
	});

	it("lists a repeated error once, with how many times it happened", () => {
		const html = sheet(["Hydration failed", "Hydration failed", "Other"]);

		expect(html).toContain("<strong>×2</strong> <code>Hydration failed</code>");
		expect(html).toContain("<li><code>Other</code></li>");
	});

	it("counts the errors of Next's dev tools apart from the app's", () => {
		const html = sheet([], 33);

		expect(html).toContain("No console errors or uncaught exceptions from the app");
		expect(html).toContain("33 more from Next's dev tools");
	});
});
