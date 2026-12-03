// What every slice's repositories share: the base interface and what saving answers. The module
// has an application layer only: each slice writes its own adapters.
export type { Repository, SaveResult } from "./application/repository";
