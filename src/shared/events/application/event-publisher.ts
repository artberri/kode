import type { DomainEvent } from "../domain/domain-event";

/**
 * Where a use case publishes the events of what it just saved, for other slices to handle. Every
 * slice takes this port from here, since the handlers behind it belong to other slices
 * (docs/decisions/0019-layered-shared-modules.md, docs/decisions/0021-in-process-domain-events.md).
 * Publishing awaits every handler, and never fails for a handler's failure: the change is saved
 * already, and the handler logs its own error.
 */
export abstract class EventPublisher {
	abstract publish(events: readonly DomainEvent[]): Promise<void>;
}
