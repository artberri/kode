import type { EventPublisher } from "../../application/event-publisher";
import type { DomainEvent } from "../../domain/domain-event";

/** A publisher that keeps what it is given instead of handing it to anyone, for tests. */
export class RecordingEventPublisher implements EventPublisher {
	readonly published: DomainEvent[] = [];
	#onPublish: (() => Promise<void>) | undefined;

	async publish(events: readonly DomainEvent[]): Promise<void> {
		await this.#onPublish?.();
		this.published.push(...events);
	}

	/** Runs `action` each time events are published, as a handler would: to see the state it sees. */
	whenPublished(action: () => Promise<void>): void {
		this.#onPublish = action;
	}
}
