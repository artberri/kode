/** The current time: the same for every slice, as the log is (docs/decisions/0022-command-query-classes-and-diod.md). */
export abstract class Clock {
	abstract now(): Date;
}
