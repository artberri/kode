import { describe, expect, it } from "vitest";

import { defaultDesign } from "../../domain/qr-design";
import { BoxFrameTextOutliner } from "../../infrastructure/__testing__/box-frame-text-outliner";
import { FakeImageRasterizer } from "../../infrastructure/__testing__/fake-image-rasterizer";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { InMemoryFileSaver } from "../../infrastructure/__testing__/in-memory-file-saver";
import { designQrCode } from "../design-qr-code";
import { exportQrCode } from "../export-qr-code";

const DESIGN = defaultDesign("Eskaneatu");

describe("a ready payload", () => {
	it("gives the same SVG as the content that encodes to it", () => {
		const encoder = new FixedMatrixEncoder();
		const fixed = designQrCode(
			{ content: { type: "payload", payload: "kode.eus" }, design: DESIGN },
			{ encoder },
		);
		const typed = designQrCode(
			{ content: { type: "text", text: "kode.eus" }, design: DESIGN },
			{ encoder },
		);

		expect(fixed.status).toBe("ready");
		expect(fixed).toEqual(typed);
	});

	it("is refused over the size limit, like typed content", () => {
		const result = designQrCode(
			{ content: { type: "payload", payload: "a".repeat(1001) }, design: DESIGN },
			{ encoder: new FixedMatrixEncoder() },
		);

		expect(result.status).toBe("invalid");
	});

	it("saves a file named from the caller's base name", async () => {
		const saver = new InMemoryFileSaver();

		const result = await exportQrCode(
			{
				content: { type: "payload", payload: "kode.eus" },
				typeName: "nire-esteka",
				design: DESIGN,
				format: "png",
			},
			{
				encoder: new FixedMatrixEncoder(),
				rasterizer: new FakeImageRasterizer({ webp: true }),
				saver,
				outliner: new BoxFrameTextOutliner(),
			},
		);

		expect(result).toEqual({ status: "saved", fileName: "kode-nire-esteka.png" });
		expect(saver.saved.map((file) => file.name)).toEqual(["kode-nire-esteka.png"]);
	});

	it("writes a payload in byte mode unless it asks for another", () => {
		const encoder = new FixedMatrixEncoder();
		designQrCode(
			{ content: { type: "payload", payload: "kode.eus" }, design: DESIGN },
			{ encoder },
		);
		designQrCode(
			{
				content: {
					type: "payload",
					payload: "HTTPS://KODE.EUS/Q/ABC",
					mode: "alphanumeric",
				},
				design: DESIGN,
			},
			{ encoder },
		);
		designQrCode(
			{ content: { type: "text", text: "HTTPS://KODE.EUS/Q/ABC" }, design: DESIGN },
			{ encoder },
		);

		expect(encoder.modes).toEqual(["byte", "alphanumeric", "byte"]);
	});

	it("exports a payload in the mode it asks for", async () => {
		const encoder = new FixedMatrixEncoder();

		await exportQrCode(
			{
				content: {
					type: "payload",
					payload: "HTTPS://KODE.EUS/Q/ABC",
					mode: "alphanumeric",
				},
				typeName: "abc",
				design: DESIGN,
				format: "svg",
			},
			{
				encoder,
				rasterizer: new FakeImageRasterizer({ webp: true }),
				saver: new InMemoryFileSaver(),
				outliner: new BoxFrameTextOutliner(),
			},
		);

		expect(encoder.modes).toEqual(["alphanumeric"]);
	});
});
