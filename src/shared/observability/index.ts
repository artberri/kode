// What use cases need from observability: its domain and application layers. The adapters
// (`ConsoleLogger`, `InMemoryLogger`) are imported by path from `infrastructure/`, so the layer
// rules keep them out of a slice's `application/`.
export { formatLogLine, type LogEntry } from "./domain/log-entry";
export type { Logger } from "./application/logger";
export {
	contextAccountId,
	runWithContext,
	setContextAccountId,
} from "./application/request-context";
export { runCommand } from "./application/run-command";
