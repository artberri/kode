import { describe, expect, it } from "vitest";

import { HEAD, verdictOf } from "./__testing__/gate-evidence.js";
import {
	COMMENT_MARKER,
	gateAction,
	gateLabel,
	gateMode,
	renderComment,
} from "./merge-gate-report.mjs";

describe("gateMode and gateAction (B6)", () => {
	const verdict = verdictOf();

	it("takes anything but off and on for shadow", () => {
		expect(gateMode()).toBe("shadow");
		expect(gateMode("")).toBe("shadow");
		expect(gateMode("shadow")).toBe("shadow");
		expect(gateMode("banana")).toBe("shadow");
		expect(gateMode("OFF")).toBe("off");
		expect(gateMode("on")).toBe("on");
	});

	it("does nothing when off, and reports in shadow, unset or unknown", () => {
		expect(gateAction("off", verdict)).toBe("none");
		expect(gateAction("shadow", verdict)).toBe("report");
		expect(gateAction(undefined, verdict)).toBe("report");
		expect(gateAction("banana", verdict)).toBe("report");
	});

	it("reports in on mode until auto-merge is built (phase 3)", () => {
		expect(gateAction("on", verdict)).toBe("report");
	});
});

describe("gateLabel and renderComment (B7)", () => {
	it("labels an eligible verdict would-merge and any other needs-owner", () => {
		expect(gateLabel(verdictOf())).toBe("gate:would-merge");
		expect(gateLabel(verdictOf({ isDraft: true }))).toBe("gate:needs-owner");
	});

	it("carries the marker, the judged sha and every reason", () => {
		const verdict = verdictOf({ isDraft: true, unresolvedThreads: 3 });
		const comment = renderComment(verdict, "shadow");
		expect(comment.startsWith(COMMENT_MARKER)).toBe(true);
		expect(comment).toContain(HEAD);
		for (const reason of verdict.reasons) {
			expect(comment).toContain(reason);
		}
		expect(comment).toContain("Shadow mode");
	});

	it("says every rule passes for an eligible verdict", () => {
		expect(renderComment(verdictOf())).toContain("Every rule passes.");
	});
});
