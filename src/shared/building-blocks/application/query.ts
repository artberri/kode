/**
 * A use case that only reads. Callers use `execute`, which runs the subclass's `handle` and logs
 * nothing: a query takes no logger (docs/decisions/0022-command-query-classes-and-diod.md).
 */
export abstract class Query<Input, Output> {
	async execute(input: Input): Promise<Output> {
		return await this.handle(input);
	}

	protected abstract handle(input: Input): Promise<Output>;
}
