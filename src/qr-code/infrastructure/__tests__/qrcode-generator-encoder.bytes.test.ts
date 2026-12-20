import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { QrcodeGeneratorEncoder } from "../qrcode-generator-encoder";

/**
 * Each content type's sample text with a hash of the matrix the encoder gave before it learned
 * the alphanumeric mode: the generator's codes must not change.
 */
const SAMPLES = [
	["link", "https://kode.eus/menua?mahaia=4#postreak", "496bfb0397c6622c"],
	["text", "Goñi · Azpeitia — 19:00 🎶", "e091821d3b9ffb69"],
	["phone", "tel:+34616149830", "4c7488baad2e85a3"],
	["whatsapp", "https://wa.me/34616149830?text=Kaixo", "8b1ef6054210b9e4"],
	["sms", "SMSTO:+34616149830:Kaixo", "66333640bde4522c"],
	["email", "mailto:kaixo@kode.eus?subject=Kaixo&body=Egun on", "79acadfb2290e4cb"],
	["wifi", "WIFI:T:WPA;S:Etxea;P:sekretua;;", "720a0eb708e71d72"],
	["contact", "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Ane Goñi\r\nEND:VCARD", "334377d1bbcd96d1"],
	[
		"event",
		"BEGIN:VEVENT\r\nSUMMARY:Bertso saioa\r\nDTSTART:20261212T190000\r\nEND:VEVENT",
		"c557a840899dc90c",
	],
	["location", "https://www.google.com/maps/search/?api=1&query=43.18,-2.26", "b0aba7a43ddfe537"],
	["social", "https://www.instagram.com/kode.eus", "d0a5c584fcde48bd"],
	["an uppercase address, as text", "HTTPS://KODE.EUS/Q/ABC234", "21145ed29add5ab8"],
] as const;

function hashOf(matrix: readonly (readonly boolean[])[]): string {
	const rows = matrix.map((row) => row.map((dark) => (dark ? "1" : "0")).join("")).join("\n");
	return createHash("sha256").update(rows).digest("hex").slice(0, 16);
}

describe("QrcodeGeneratorEncoder in byte mode", () => {
	it.each(SAMPLES)("still gives %s the same matrix", (_name, text, hash) => {
		expect(hashOf(new QrcodeGeneratorEncoder().encode(text))).toBe(hash);
		expect(hashOf(new QrcodeGeneratorEncoder().encode(text, "byte"))).toBe(hash);
	});
});
