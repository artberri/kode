import {
	type Campaign,
	type CampaignField,
	type CampaignInput,
	destinationWithCampaign,
	parseCampaign,
} from "./campaign";
import { type Destination, type DestinationResult, parseDestination } from "./destination";
import { parseShortLinkTitle, type ShortLinkTitleResult } from "./short-link";

/** What a link's owner can change: everything but its code and status. */
export interface ShortLinkDetails {
	readonly destination: Destination;
	readonly title: string | undefined;
	readonly campaign: Campaign;
}

/** The address a link with these details redirects to: its destination with its campaign. */
export function finalAddress({ destination, campaign }: ShortLinkDetails): string {
	return destinationWithCampaign(destination, campaign);
}

/** The details as typed in the form. */
export interface ShortLinkDetailsInput extends CampaignInput {
	readonly destination: string;
	readonly title?: string | undefined;
}

/** Why a detail was refused: the field and its reason. */
export type ShortLinkDetailsInvalid =
	| {
			readonly field: "destination";
			readonly reason: Extract<DestinationResult, { status: "invalid" }>["reason"];
	  }
	| {
			readonly field: "title";
			readonly reason: Extract<ShortLinkTitleResult, { status: "invalid" }>["reason"];
	  }
	| { readonly field: CampaignField; readonly reason: "campaign-too-long" };

export type ShortLinkDetailsResult =
	| { readonly status: "valid"; readonly details: ShortLinkDetails }
	| ({ readonly status: "invalid" } & ShortLinkDetailsInvalid);

/** Checks the details as typed, in the form's order, answering the first field refused. */
export function parseShortLinkDetails(input: ShortLinkDetailsInput): ShortLinkDetailsResult {
	const destination = parseDestination(input.destination);
	if (destination.status === "invalid") {
		return { status: "invalid", field: "destination", reason: destination.reason };
	}
	const title = parseShortLinkTitle(input.title);
	if (title.status === "invalid") {
		return { status: "invalid", field: "title", reason: title.reason };
	}
	const campaign = parseCampaign(input);
	if (campaign.status === "invalid") {
		return { status: "invalid", field: campaign.field, reason: campaign.reason };
	}
	return {
		status: "valid",
		details: {
			destination: destination.destination,
			title: title.title,
			campaign: campaign.campaign,
		},
	};
}
