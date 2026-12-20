import process from "node:process";

// Node runs this file directly, so it imports its siblings by their real extension.
import { collect, repository } from "./merge-gate-github.mts";
import { gateAction, gateLabel, gateVerdict, renderComment } from "./merge-gate-rules.mts";

// The merge gate (docs/decisions/0036): after a factory run's OCR review and fixes, decides whether
// its pull request is low-risk enough to merge itself or needs the owner, and says why.
// Usage: node scripts/factory/merge-gate.mts <pull request number>
// Reads the pull request with gh and prints one JSON object: the verdict (`Verdict`) with what to do
// about it for the FACTORY_AUTOMERGE mode (`action`), its `label` and the `comment` to post; or
// `{ "skipped": <reason> }` for a pull request that gets no verdict. Exits 1 only when it can't read.
// publish-gate.sh posts the result. The rules are in merge-gate-rules.mts.

if (import.meta.main) {
	try {
		const number = process.argv[2];
		if (number === undefined || !/^\d+$/u.test(number)) {
			throw new Error("Usage: node scripts/factory/merge-gate.mts <pull request number>");
		}
		const verdict = gateVerdict(collect(number, repository()));
		if (verdict === undefined) {
			process.stdout.write(
				`${JSON.stringify({ skipped: "not an open factory pull request" })}\n`,
			);
		} else {
			const mode = process.env["FACTORY_AUTOMERGE"];
			const output = {
				...verdict,
				action: gateAction(mode, verdict),
				label: gateLabel(verdict),
				comment: renderComment(verdict, mode),
			};
			process.stdout.write(`${JSON.stringify(output)}\n`);
		}
	} catch (error) {
		process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
		process.exitCode = 1;
	}
}
