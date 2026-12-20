import type { QrDesign } from "./qr-design";

/** What a saved design is made of: what `restore` takes. */
export interface LinkQrDesignProps {
	/** A UUIDv7. */
	readonly id: string;
	/** The account that owns the short link. */
	readonly accountId: string;
	/** The short link's code, which is never reused, so it names the link for good. */
	readonly code: string;
	/** The design; `undefined` when what was stored can't be read as one (see `upgradeStoredDesign`). */
	readonly design: QrDesign | undefined;
	readonly createdAt: Date;
	/** When the design was last saved. */
	readonly updatedAt: Date;
}

/** What a first save starts from. */
export interface NewLinkQrDesign {
	readonly id: string;
	readonly accountId: string;
	readonly code: string;
	readonly design: QrDesign;
	readonly now: Date;
}

/**
 * The QR design saved with a short link, one per link. It is immutable: frozen once built, and
 * saving again returns a new one (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class LinkQrDesign implements LinkQrDesignProps {
	/** Only for its type: a private member makes `LinkQrDesign` nominal. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly accountId: string;
	readonly code: string;
	readonly design: QrDesign | undefined;
	readonly createdAt: Date;
	readonly updatedAt: Date;

	private constructor(props: LinkQrDesignProps) {
		this.id = props.id;
		this.accountId = props.accountId;
		this.code = props.code;
		this.design =
			props.design === undefined
				? undefined
				: Object.freeze({
						...props.design,
						colours: Object.freeze({ ...props.design.colours }),
					});
		this.createdAt = new Date(props.createdAt);
		this.updatedAt = new Date(props.updatedAt);
		Object.freeze(this);
	}

	/** A design saved for the first time, `now`. */
	static create({ now, ...saved }: NewLinkQrDesign): LinkQrDesign {
		return new LinkQrDesign({ ...saved, createdAt: now, updatedAt: now });
	}

	/** A saved design as it was stored. */
	static restore(props: LinkQrDesignProps): LinkQrDesign {
		return new LinkQrDesign(props);
	}

	/** The same link's design replaced by a new one, saved `now`. */
	redesign(design: QrDesign, now: Date): LinkQrDesign {
		return new LinkQrDesign({
			id: this.id,
			accountId: this.accountId,
			code: this.code,
			design,
			createdAt: this.createdAt,
			updatedAt: now,
		});
	}
}
