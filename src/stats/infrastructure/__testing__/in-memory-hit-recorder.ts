import type { HitRecorder } from "../../application/hit-recorder";
import type { Hit } from "../../domain/hit";

/** A recorder that keeps the hits, or throws when a test says so. */
export class InMemoryHitRecorder implements HitRecorder {
	readonly hits: Hit[] = [];
	failWith: Error | undefined;

	record(hit: Hit): void {
		if (this.failWith !== undefined) {
			throw this.failWith;
		}
		this.hits.push(hit);
	}
}
