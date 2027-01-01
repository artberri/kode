import type { HitRecorder } from "../../application/hit-recorder";
import type { Hit } from "../../domain/hit";
import { AnalyticsEngineHitRecorder } from "../analytics-engine-hit-recorder";
import { InMemoryHitRecorder } from "./in-memory-hit-recorder";

// What HitRecorder's contract test runs against: the fake, and the Analytics Engine adapter over a
// dataset that keeps what it is given.

export interface RecordedHit {
	readonly shortLinkId: string;
	readonly kind: string;
}

export interface HitRecorderBackend {
	readonly name: string;
	readonly open: () => { readonly recorder: HitRecorder; read: () => readonly RecordedHit[] };
}

const inMemory: HitRecorderBackend = {
	name: "in memory",
	open: () => {
		const recorder = new InMemoryHitRecorder();
		return {
			recorder,
			read: () => recorder.hits.map(({ shortLinkId, kind }: Hit) => ({ shortLinkId, kind })),
		};
	},
};

function textOf(value: unknown): string {
	return typeof value === "string" ? value : "";
}

const analyticsEngine: HitRecorderBackend = {
	name: "Analytics Engine",
	open: () => {
		const points: AnalyticsEngineDataPoint[] = [];
		const dataset: AnalyticsEngineDataset = {
			writeDataPoint: (point) => {
				if (point !== undefined) {
					points.push(point);
				}
			},
		};
		return {
			recorder: new AnalyticsEngineHitRecorder(dataset),
			read: () =>
				points.map((point) => ({
					shortLinkId: textOf(point.indexes?.[0]),
					kind: textOf(point.blobs?.[0]),
				})),
		};
	},
};

export const HIT_RECORDER_BACKENDS: readonly HitRecorderBackend[] = [inMemory, analyticsEngine];
