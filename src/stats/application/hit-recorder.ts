import type { Hit } from "../domain/hit";

/** Where hits are written. A write is fire-and-forget: it never waits on the network. */
export abstract class HitRecorder {
	abstract record(hit: Hit): void;
}
