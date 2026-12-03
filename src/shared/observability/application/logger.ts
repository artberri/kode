import type { LogEntry } from "../domain/log-entry";

/**
 * Where a use case writes its log lines: the command's own line, through `runCommand`, and what a
 * status can't carry (why a challenge failed, a provider's error code). Entries are the closed
 * `LogEntry`, so nothing personal fits. Every slice takes this port from here rather than declaring
 * its own, since every slice logs to the same place (docs/decisions/0019-layered-shared-modules.md).
 */
export abstract class Logger {
	abstract log(entry: LogEntry): void;
}
