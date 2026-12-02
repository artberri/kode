import type { EmailAddress } from "./email-address";

/** A person's place in KODE, known by one email address, which owns everything they make. */
export interface Account {
	/** A UUIDv7. */
	readonly id: string;
	readonly email: EmailAddress;
}
