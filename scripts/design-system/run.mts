import { execFile } from "node:child_process";

/** Runs a command; its error carries what it printed to stderr. */
export async function run(command: string, args: readonly string[], cwd: string): Promise<void> {
	await new Promise<void>((resolve, reject) => {
		execFile(command, args, { cwd }, (error) => {
			if (error === null) resolve();
			else reject(new Error(`${command} failed`, { cause: error }));
		});
	});
}
