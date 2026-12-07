const DAY_MS = 24 * 60 * 60 * 1000;

/** A session lasts this long from its last use. */
export const SESSION_IDLE_MS = 14 * DAY_MS;

/** However often it is used, a session ends this long after it signed in. */
export const SESSION_MAX_MS = 90 * DAY_MS;

/**
 * A sensitive action passes the re-authentication check at once within this long of the session's
 * sign-in; after it, the check asks for a code sent to the account's address.
 */
export const RECENT_SIGN_IN_MS = 10 * 60 * 1000;

/** A session's use renews it at most this often, so reading it rarely writes it. */
const RENEWAL_INTERVAL_MS = DAY_MS;

/** What a session is made of: what `restore` takes. */
export interface SessionProps {
	/** A UUIDv7, the stored row's id. */
	readonly id: string;
	/** The SHA-256 of the secret the browser's cookie holds, in hex: the secret itself is never stored. */
	readonly idHash: string;
	readonly accountId: string;
	/** When the browser signed in, so a sensitive action can ask for a recent sign-in. */
	readonly signedInAt: Date;
	readonly lastUsedAt: Date;
	readonly expiresAt: Date;
}

/** What a new session starts from. */
export interface NewSession {
	readonly id: string;
	readonly idHash: string;
	readonly accountId: string;
	readonly now: Date;
}

/** When a session last used at `lastUsedAt` expires: 14 days later, and never past 90 days from sign-in. */
function expiry(signedInAt: Date, lastUsedAt: Date): Date {
	return new Date(
		Math.min(lastUsedAt.getTime() + SESSION_IDLE_MS, signedInAt.getTime() + SESSION_MAX_MS),
	);
}

/**
 * One browser signed in to one account, from sign-in until it expires or signs out
 * (docs/decisions/0018-accounts-and-sign-in.md). It is immutable: frozen once built, and a change
 * returns a new session (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class Session implements SessionProps {
	/** Only for its type: a private member makes `Session` nominal. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly idHash: string;
	readonly accountId: string;
	/** Copies of the dates it was given: `Object.freeze` can't stop a `Date` changing, so leave them as they are. */
	readonly signedInAt: Date;
	readonly lastUsedAt: Date;
	readonly expiresAt: Date;

	private constructor(props: SessionProps) {
		this.id = props.id;
		this.idHash = props.idHash;
		this.accountId = props.accountId;
		this.signedInAt = new Date(props.signedInAt);
		this.lastUsedAt = new Date(props.lastUsedAt);
		this.expiresAt = new Date(props.expiresAt);
		Object.freeze(this);
	}

	/** A session signed in at `now`, lasting 14 days. */
	static create({ now, ...session }: NewSession): Session {
		return new Session({
			...session,
			signedInAt: now,
			lastUsedAt: now,
			expiresAt: expiry(now, now),
		});
	}

	/** A session as it was stored. */
	static restore(props: SessionProps): Session {
		return new Session(props);
	}

	isExpired(now: Date): boolean {
		return now.getTime() >= this.expiresAt.getTime();
	}

	/** Whether a use at `now` renews the session: it was last used a day or more ago. */
	isDueForRenewal(now: Date): boolean {
		return now.getTime() - this.lastUsedAt.getTime() >= RENEWAL_INTERVAL_MS;
	}

	/** Whether the session signed in within the last 10 minutes, so a sensitive action needs no code. */
	signedInRecently(now: Date): boolean {
		return now.getTime() - this.signedInAt.getTime() < RECENT_SIGN_IN_MS;
	}

	/**
	 * The session after its owner proved it is them again at `now`, by a code sent to the account's
	 * address: it counts as signed in then, so it lasts 14 days from then and up to 90.
	 */
	markSignedIn(now: Date): Session {
		return new Session({
			id: this.id,
			idHash: this.idHash,
			accountId: this.accountId,
			signedInAt: now,
			lastUsedAt: now,
			expiresAt: expiry(now, now),
		});
	}

	/** The session used at `now`: lasting 14 days from then, up to its 90-day cap. */
	renew(now: Date): Session {
		return new Session({
			id: this.id,
			idHash: this.idHash,
			accountId: this.accountId,
			signedInAt: this.signedInAt,
			lastUsedAt: now,
			expiresAt: expiry(this.signedInAt, now),
		});
	}
}
