import type { Logger } from "@/shared/observability";

import type { EventPublisher } from "../application/event-publisher";
import type { DomainEvent, DomainEventOf } from "../domain/domain-event";

/** What handles an event: a use case of another slice, wired in `src/app/`. */
export type EventHandler<Event extends DomainEvent> = (event: Event) => Promise<unknown>;

/** The handlers of each event type, in the order they run. */
export type EventHandlers = {
	readonly [Type in DomainEvent["type"]]?: readonly EventHandler<DomainEventOf<Type>>[];
};

/**
 * Hands each event to its handlers in this process, awaiting each one in turn before the next, so
 * nothing is cut off once the response is sent (docs/decisions/0021-in-process-domain-events.md). A
 * handler that throws is logged, with the event's type only, and the next one runs: the change
 * the event reports is saved already, and a sweep in the jobs Worker catches what it left.
 */
export class InProcessEventPublisher implements EventPublisher {
	readonly #handlers: EventHandlers;
	readonly #logger: Logger;

	constructor(handlers: EventHandlers, logger: Logger) {
		this.#handlers = handlers;
		this.#logger = logger;
	}

	async publish(events: readonly DomainEvent[]): Promise<void> {
		for (const event of events) {
			for (const handler of handlersOf(this.#handlers, event)) {
				try {
					// oxlint-disable-next-line no-await-in-loop -- handlers run one after the other, in order
					await handler(event);
				} catch {
					this.#logger.log({
						event: "events.handle_event",
						outcome: "failed",
						reason: event.type,
					});
				}
			}
		}
	}
}

/** The handlers of the event's own type, which `EventHandlers` keys by that type. */
function handlersOf<Event extends DomainEvent>(
	handlers: EventHandlers,
	event: Event,
): readonly EventHandler<Event>[] {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the map pairs each type with handlers of that type's event; TypeScript can't follow the correlation
	return (handlers[event.type] ?? []) as readonly EventHandler<Event>[];
}
