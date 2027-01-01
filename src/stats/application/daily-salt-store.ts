import type { DailySalt, UtcDay } from "../domain/daily-salt";

/** Where the daily salts are kept, each expiring by itself when its UTC day ends. */
export abstract class DailySaltStore {
	/** The day's salt, or none when it wasn't made or has expired. */
	abstract find(day: UtcDay): Promise<DailySalt | undefined>;
	/** Makes the day's salt unless it exists: an existing one is never replaced. */
	abstract ensure(day: UtcDay): Promise<"created" | "existing">;
}
