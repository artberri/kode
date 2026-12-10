/**
 * The accounts slice deleted an account and everything it held of it: the account, its sessions and
 * its challenges. Each slice that keeps something the account owned deletes it on hearing this
 * (docs/decisions/0021-in-process-domain-events.md).
 */
export interface AccountDeleted {
	readonly type: "account.deleted";
	readonly accountId: string;
	readonly occurredAt: Date;
}

/**
 * A past-tense fact one slice publishes and others handle: plain, typed data, so any slice can read
 * it without importing another (docs/decisions/0021-in-process-domain-events.md).
 */
export type DomainEvent = AccountDeleted;

/** The event of a type. */
export type DomainEventOf<Type extends DomainEvent["type"]> = Extract<DomainEvent, { type: Type }>;
