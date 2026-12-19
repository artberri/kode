import { type Clock, Command } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";
import type { Logger } from "@/shared/observability";

import { ShortLink } from "../domain/short-link";
import {
	drawShortLinkCode,
	parseShortLinkCode,
	type ShortLinkCode,
	type ShortLinkCodeResult,
} from "../domain/short-link-code";
import {
	finalAddress,
	parseShortLinkDetails,
	type ShortLinkDetailsInvalid,
} from "../domain/short-link-details";
import type { DestinationChecker, UnsafeDestination } from "./destination-checker";
import type { RandomSource } from "./random-source";
import { type RedirectDirectory, redirectEntryOf } from "./redirect-directory";
import type { ShortLinkRepository } from "./short-link-repository";

/** A random code is drawn at most this many times when the ones before it were taken: once, and 5 more. */
const RANDOM_DRAWS = 6;

export interface CreateShortLinkInput {
	/** The signed-in account, which will own the link. */
	readonly accountId: string;
	/** As typed. Never logged. */
	readonly destination: string;
	/** The code typed in the form, if any; empty or missing draws a random one. Never logged. */
	readonly code?: string | undefined;
	/** The random code the form proposed in the code field, so an unchanged one is redrawn if it was taken meanwhile. */
	readonly proposedCode?: string | undefined;
	/** Never logged, nor are the campaign's fields. */
	readonly title?: string | undefined;
	readonly source?: string | undefined;
	readonly medium?: string | undefined;
	readonly campaign?: string | undefined;
}

/** Why a field was refused. */
export type CreateShortLinkInvalid =
	| ShortLinkDetailsInvalid
	| UnsafeDestination
	| {
			readonly field: "code";
			readonly reason:
				| Extract<ShortLinkCodeResult, { status: "invalid" }>["reason"]
				| "code-taken";
	  };

/** What creating a short link answers: its code, or the first field refused and why. */
export type CreateShortLinkResult =
	| { readonly status: "created"; readonly code: string }
	| ({ readonly status: "invalid" } & CreateShortLinkInvalid);

/** The code a person chose: `undefined` when they left the field empty. */
function chosenCode(input: string | undefined): ShortLinkCodeResult | undefined {
	return input === undefined || input.trim() === "" ? undefined : parseShortLinkCode(input);
}

/**
 * Creates an active short link for the signed-in account, under a code it chose or a random one,
 * and writes its redirect entry. The link is saved first; when its entry can't be written, the
 * link is deleted again, its code staying taken, and the use case fails, so the person can retry.
 */
export class CreateShortLink extends Command<CreateShortLinkInput, CreateShortLinkResult> {
	protected readonly event = "short_links.create_short_link";
	readonly #links: ShortLinkRepository;
	readonly #directory: RedirectDirectory;
	readonly #random: RandomSource;
	readonly #checker: DestinationChecker;

	constructor(
		links: ShortLinkRepository,
		directory: RedirectDirectory,
		random: RandomSource,
		checker: DestinationChecker,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#links = links;
		this.#directory = directory;
		this.#random = random;
		this.#checker = checker;
	}

	protected async handle(input: CreateShortLinkInput): Promise<CreateShortLinkResult> {
		const details = parseShortLinkDetails(input);
		if (details.status === "invalid") {
			return details;
		}
		const chosen = chosenCode(input.code);
		if (chosen?.status === "invalid") {
			return { status: "invalid", field: "code", reason: chosen.reason };
		}
		const address = finalAddress(details.details);
		if ((await this.#checker.unsafe([address])).has(address)) {
			return { status: "invalid", field: "destination", reason: "unsafe-destination" };
		}
		const now = this.clock.now();
		const newLink = (code: ShortLinkCode) =>
			ShortLink.create({
				id: uuidv7(now.getTime()),
				accountId: input.accountId,
				code,
				...details.details,
				now,
				checked: true,
			});
		const link = await this.#saveNew(newLink, chosen?.code, input.proposedCode);
		if (link === undefined) {
			return { status: "invalid", field: "code", reason: "code-taken" };
		}
		try {
			await this.#directory.put(link.code, redirectEntryOf(link));
		} catch (error) {
			await this.#links.delete(link.id);
			throw error;
		}
		return { status: "created", code: link.code };
	}

	/**
	 * Saves the link under the chosen code, or `undefined` when another link holds it; a proposed
	 * code nobody changed, or no code, gets random ones until one is free.
	 */
	async #saveNew(
		newLink: (code: ShortLinkCode) => ShortLink,
		chosen: ShortLinkCode | undefined,
		proposedCode: string | undefined,
	): Promise<ShortLink | undefined> {
		if (chosen !== undefined) {
			const link = newLink(chosen);
			if ((await this.#links.save(link)).status === "saved") {
				return link;
			}
			const proposed = chosenCode(proposedCode);
			if (proposed?.status !== "valid" || proposed.code !== chosen) {
				return undefined;
			}
		}
		return await this.#saveUnderRandomCode(newLink, RANDOM_DRAWS);
	}

	/** Saves the link under a random code, drawing again while it is taken, `draws` times at most. */
	async #saveUnderRandomCode(
		newLink: (code: ShortLinkCode) => ShortLink,
		draws: number,
	): Promise<ShortLink> {
		if (draws === 0) {
			throw new Error(`No free random code after ${RANDOM_DRAWS} draws`);
		}
		const link = newLink(drawShortLinkCode(() => this.#random.uint32()));
		if ((await this.#links.save(link)).status === "saved") {
			return link;
		}
		return await this.#saveUnderRandomCode(newLink, draws - 1);
	}
}
