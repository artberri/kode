import type { HitRecorder } from "../application/hit-recorder";
import { type Hit, hitDataPoint } from "../domain/hit";

/** Writes each hit as one data point of the `HITS` dataset, indexed by the link's id. */
export class AnalyticsEngineHitRecorder implements HitRecorder {
	readonly #dataset: AnalyticsEngineDataset;

	constructor(dataset: AnalyticsEngineDataset) {
		this.#dataset = dataset;
	}

	record(hit: Hit): void {
		const { index, blobs, doubles } = hitDataPoint(hit);
		this.#dataset.writeDataPoint({
			indexes: [index],
			blobs: [...blobs],
			doubles: [...doubles],
		});
	}
}
