import type { EmailAddress } from "./email-address";

/** What an account is made of: what `create` and `restore` take. */
export interface AccountProps {
	/** A UUIDv7. */
	readonly id: string;
	readonly email: EmailAddress;
}

/**
 * A person's place in KODE, known by one email address, which owns everything they make. It is
 * immutable: frozen once built, and a change returns a new account
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class Account implements AccountProps {
	/** Only for its type: a private member makes `Account` nominal, so a look-alike object isn't one. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly email: EmailAddress;

	private constructor({ id, email }: AccountProps) {
		this.id = id;
		this.email = email;
		Object.freeze(this);
	}

	/** A new account for an address, under a fresh UUIDv7. */
	static create(props: AccountProps): Account {
		return new Account(props);
	}

	/** An account as it was stored. */
	static restore(props: AccountProps): Account {
		return new Account(props);
	}
}
