import type { EmailAddress } from "./email-address";

/** An account as storage keeps it: what `restore` takes and `toSnapshot` gives. */
export interface AccountSnapshot {
	/** A UUIDv7. */
	readonly id: string;
	readonly email: EmailAddress;
}

/**
 * A person's place in KODE, known by one email address, which owns everything they make. It is
 * immutable: a change returns a new account (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class Account {
	readonly #state: AccountSnapshot;

	private constructor(state: AccountSnapshot) {
		this.#state = state;
	}

	/** A new account for an address, under a fresh UUIDv7. */
	static create({ id, email }: AccountSnapshot): Account {
		return new Account({ id, email });
	}

	/** An account as it was stored. */
	static restore({ id, email }: AccountSnapshot): Account {
		return new Account({ id, email });
	}

	get id(): string {
		return this.#state.id;
	}

	get email(): EmailAddress {
		return this.#state.email;
	}

	toSnapshot(): AccountSnapshot {
		return { ...this.#state };
	}
}
