import type { EmailAddress } from "./email-address";

/** What an account is made of: what `restore` takes. */
export interface AccountProps {
	/** A UUIDv7. */
	readonly id: string;
	readonly email: EmailAddress;
	/** When the account was created: its settings show it, and its data export holds it. */
	readonly createdAt: Date;
	/** When it accepted the terms of use: on sign-up, when it was created. */
	readonly termsAcceptedAt: Date;
	/** Which version of the terms it accepted (`TERMS_VERSION` at the time). */
	readonly termsVersion: string;
}

/** What a new account starts from. */
export interface NewAccount {
	readonly id: string;
	readonly email: EmailAddress;
	readonly now: Date;
	/** The version of the terms it accepted to be created, at `now`. */
	readonly termsVersion: string;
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
	/** A copy of the date it was given: `Object.freeze` can't stop a `Date` changing, so leave it as it is. */
	readonly createdAt: Date;
	/** A copy too, as `createdAt` is. */
	readonly termsAcceptedAt: Date;
	readonly termsVersion: string;

	private constructor({ id, email, createdAt, termsAcceptedAt, termsVersion }: AccountProps) {
		this.id = id;
		this.email = email;
		this.createdAt = new Date(createdAt);
		this.termsAcceptedAt = new Date(termsAcceptedAt);
		this.termsVersion = termsVersion;
		Object.freeze(this);
	}

	/**
	 * A new account for an address, created at `now`, under a fresh UUIDv7, having accepted
	 * `termsVersion` of the terms at `now`: no account exists without them.
	 */
	static create({ id, email, now, termsVersion }: NewAccount): Account {
		return new Account({ id, email, createdAt: now, termsAcceptedAt: now, termsVersion });
	}

	/** An account as it was stored. */
	static restore(props: AccountProps): Account {
		return new Account(props);
	}

	/** The account known by another address from now on: the same id, created when it was. */
	changeEmail(email: EmailAddress): Account {
		return new Account({
			id: this.id,
			email,
			createdAt: this.createdAt,
			termsAcceptedAt: this.termsAcceptedAt,
			termsVersion: this.termsVersion,
		});
	}
}
