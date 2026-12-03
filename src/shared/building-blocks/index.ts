// What every slice builds on (docs/decisions/0022-command-query-classes-and-diod.md): the command
// and query bases, the repository base and the clock port. The adapters are imported by path,
// `SystemClock` from `infrastructure/` and the tests' `FixedClock` from `infrastructure/__testing__/`,
// so the layer rules keep them out of a slice's `application/`.
export { Clock } from "./application/clock";
export { Command } from "./application/command";
export { Query } from "./application/query";
export { Repository, type SaveResult } from "./application/repository";
