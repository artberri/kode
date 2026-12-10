import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { RedirectEntry } from "../../application/redirect-directory";
import { shortLinkCode } from "../__testing__/fixtures";
import {
	type OpenRedirectBackend,
	REDIRECT_BACKENDS,
} from "../__testing__/redirect-directory-backends";

const ENTRY: RedirectEntry = {
	destination: "https://example.com/azoka?utm_source=newsletter#ordutegia",
	status: "active",
	shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
};

describe.each(REDIRECT_BACKENDS)("RedirectDirectory, $name", (backend) => {
	let open: OpenRedirectBackend;

	beforeAll(async () => {
		open = await backend.open();
	});

	afterAll(async () => {
		await open.dispose();
	});

	it("writes a code's entry", async () => {
		const code = shortLinkCode("abc234");

		await open.directory.put(code, ENTRY);

		expect(await open.read(code)).toEqual(ENTRY);
	});

	it("replaces the entry a code had", async () => {
		const code = shortLinkCode("def567");
		await open.directory.put(code, ENTRY);

		const paused: RedirectEntry = {
			...ENTRY,
			destination: "https://example.org/",
			status: "paused",
		};
		await open.directory.put(code, paused);

		expect(await open.read(code)).toEqual(paused);
	});

	it("removes a code's entry, and leaves other codes' alone", async () => {
		const [removed, kept] = [shortLinkCode("ghj892"), shortLinkCode("kmn345")];
		await open.directory.put(removed, ENTRY);
		await open.directory.put(kept, ENTRY);

		await open.directory.remove(removed);

		expect(await open.read(removed)).toBeUndefined();
		expect(await open.read(kept)).toEqual(ENTRY);
	});

	it("reads back the entry it wrote", async () => {
		const code = shortLinkCode("stu923");
		await open.directory.put(code, ENTRY);

		expect(await open.directory.get(code)).toStrictEqual(ENTRY);
	});

	it("reads nothing for a code with no entry", async () => {
		expect(await open.directory.get(shortLinkCode("vwx456"))).toBeUndefined();
	});

	it("reads nothing for a code whose entry it removed", async () => {
		const code = shortLinkCode("yza789");
		await open.directory.put(code, ENTRY);
		await open.directory.remove(code);

		expect(await open.directory.get(code)).toBeUndefined();
	});

	it("removes nothing, and doesn't fail, for a code with no entry", async () => {
		await expect(open.directory.remove(shortLinkCode("pqr678"))).resolves.toBeUndefined();
	});
});
