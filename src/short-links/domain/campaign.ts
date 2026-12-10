import type { Destination } from "./destination";

/** The longest a campaign field can be, in characters. */
export const CAMPAIGN_FIELD_MAX_LENGTH = 100;

/** A campaign's fields, each added to the destination as its `utm_*` parameter. */
const PARAMETERS = {
	source: "utm_source",
	medium: "utm_medium",
	campaign: "utm_campaign",
} as const;

export type CampaignField = keyof typeof PARAMETERS;

/**
 * The optional `utm_source`, `utm_medium` and `utm_campaign` a short link adds to its destination
 * when it redirects. Each is trimmed, at most 100 characters, and `undefined` when left empty.
 */
export interface Campaign {
	readonly source: string | undefined;
	readonly medium: string | undefined;
	readonly campaign: string | undefined;
}

/** A campaign with no fields: the destination as it is. */
export const NO_CAMPAIGN: Campaign = Object.freeze({
	source: undefined,
	medium: undefined,
	campaign: undefined,
});

/** The fields as typed, any of them missing. */
export type CampaignInput = { readonly [Field in CampaignField]?: string | undefined };

export type CampaignResult =
	| { readonly status: "valid"; readonly campaign: Campaign }
	| {
			readonly status: "invalid";
			readonly field: CampaignField;
			readonly reason: "campaign-too-long";
	  };

const FIELDS: readonly CampaignField[] = ["source", "medium", "campaign"];

/** Checks a campaign's fields as typed: each trimmed, empty meaning none, at most 100 characters. */
export function parseCampaign(input: CampaignInput): CampaignResult {
	const fields: Record<CampaignField, string | undefined> = { ...NO_CAMPAIGN };
	for (const field of FIELDS) {
		const value = input[field]?.trim() ?? "";
		if (value.length > CAMPAIGN_FIELD_MAX_LENGTH) {
			return { status: "invalid", field, reason: "campaign-too-long" };
		}
		fields[field] = value === "" ? undefined : value;
	}
	return { status: "valid", campaign: Object.freeze(fields) };
}

/** A query parameter's name as a server reads it: `+` as a space, percent-decoded where it can be. */
function parameterName(pair: string): string {
	const [name = ""] = pair.split("=", 1);
	try {
		return decodeURIComponent(name.replaceAll("+", " "));
	} catch {
		return name;
	}
}

/**
 * The address a short link redirects to: the destination with its campaign's fields as `utm_*`
 * parameters, each replacing the same parameter if the destination had it. Every other parameter
 * stays as it was written, in its order, and so does the fragment.
 */
export function destinationWithCampaign(destination: Destination, campaign: Campaign): string {
	const added = FIELDS.flatMap((field) => {
		const value = campaign[field];
		return value === undefined ? [] : [[PARAMETERS[field], value] as const];
	});
	if (added.length === 0) {
		return destination;
	}
	const replaced = new Set<string>(added.map(([name]) => name));
	const url = new URL(destination);
	const kept = url.search
		.slice(1)
		.split("&")
		.filter((pair) => pair !== "" && !replaced.has(parameterName(pair)));
	url.search = [
		...kept,
		...added.map(([name, value]) => `${name}=${encodeURIComponent(value)}`),
	].join("&");
	return url.href;
}
