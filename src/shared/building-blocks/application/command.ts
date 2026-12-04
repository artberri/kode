import { type LogEntry, type Logger, runCommand } from "@/shared/observability";

import type { Clock } from "./clock";

/**
 * A use case that changes something. Callers use `execute`, which runs the subclass's `handle`
 * through `runCommand`, so every command logs exactly one line with the `status` it answered, or
 * `error` when it threw, timed by its clock, and the `count` it answered, if any. A subclass names its `event` and never overrides
 * `execute` (docs/decisions/0022-command-query-classes-and-diod.md).
 */
export abstract class Command<
	Input,
	Output extends { readonly status: string; readonly count?: number },
> {
	/** The command's log event, `<slice>.<command_in_snake_case>`. */
	protected abstract readonly event: LogEntry["event"];
	protected readonly logger: Logger;
	protected readonly clock: Clock;

	protected constructor(logger: Logger, clock: Clock) {
		this.logger = logger;
		this.clock = clock;
	}

	async execute(input: Input): Promise<Output> {
		return await runCommand(this.event, async () => await this.handle(input), {
			logger: this.logger,
			now: () => this.clock.now().getTime(),
		});
	}

	protected abstract handle(input: Input): Promise<Output>;
}
