// What use cases need from the events module: its domain and application layers. The adapters are
// imported by path, `InProcessEventPublisher` from `infrastructure/` and the tests'
// `RecordingEventPublisher` from `infrastructure/__testing__/`, so the layer rules keep them out
// of a slice's `application/`.
export type {
	AccountDeleted,
	DomainEvent,
	DomainEventOf,
	ShortLinkDeleted,
} from "./domain/domain-event";
export { EventPublisher } from "./application/event-publisher";
