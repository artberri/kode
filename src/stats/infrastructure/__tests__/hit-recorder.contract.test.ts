import { describe, expect, it } from "vitest";

import type { Hit } from "../../domain/hit";
import { HIT_RECORDER_BACKENDS } from "../__testing__/hit-recorder-backends";

const HIT: Hit = {
	shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
	kind: "qr",
	country: "ES",
	region: "ES-PV",
	language: "eu",
	referrer: "",
	campaign: { source: "", medium: "", campaign: "" },
	userAgent: { device: "mobile", browser: "Safari", os: "iOS", inApp: "", bot: false },
	visitor: "",
};

describe.each(HIT_RECORDER_BACKENDS)("HitRecorder, $name", (backend) => {
	it("records each hit once, with its link and kind", () => {
		const { recorder, read } = backend.open();

		recorder.record(HIT);
		recorder.record({ ...HIT, kind: "click" });

		expect(read()).toStrictEqual([
			{ shortLinkId: HIT.shortLinkId, kind: "qr" },
			{ shortLinkId: HIT.shortLinkId, kind: "click" },
		]);
	});
});
