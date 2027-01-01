// oxlint-disable import/max-dependencies -- it builds every use case of the slice, one import each

import { CreateShortLink } from "../../application/create-short-link";
import { DeleteAccountShortLinks } from "../../application/delete-account-short-links";
import { DeleteOldShortLinkCreations } from "../../application/delete-old-short-link-creations";
import { DeleteShortLink } from "../../application/delete-short-link";
import { EditShortLink } from "../../application/edit-short-link";
import { FindOwnersOfShortLinks } from "../../application/find-owners-of-short-links";
import { GetShortLink } from "../../application/get-short-link";
import { ListShortLinkOwners } from "../../application/list-short-link-owners";
import { ListShortLinks } from "../../application/list-short-links";
import { PauseShortLink } from "../../application/pause-short-link";
import { ProposeShortLinkCode } from "../../application/propose-short-link-code";
import { RecheckDestinations } from "../../application/recheck-destinations";
import { ResumeShortLink } from "../../application/resume-short-link";
import type { shortLinkDependencies } from "./dependencies";

// For the short-links slice's tests, beside the fakes in `dependencies.ts`.

/** Every short-link use case, built by hand from the fakes, as the container will build them. */
export function shortLinkUseCases({
	links,
	creations,
	directory,
	random,
	checker,
	blocklist,
	events,
	clock,
	logger,
}: ReturnType<typeof shortLinkDependencies>) {
	return {
		createShortLink: new CreateShortLink(
			links,
			creations,
			directory,
			random,
			checker,
			clock,
			logger,
		),
		editShortLink: new EditShortLink(links, directory, checker, clock, logger),
		pauseShortLink: new PauseShortLink(links, directory, clock, logger),
		resumeShortLink: new ResumeShortLink(links, directory, clock, logger),
		recheckDestinations: new RecheckDestinations(
			links,
			directory,
			checker,
			blocklist,
			clock,
			logger,
		),
		deleteShortLink: new DeleteShortLink(links, directory, events, clock, logger),
		deleteAccountShortLinks: new DeleteAccountShortLinks(
			links,
			creations,
			directory,
			clock,
			logger,
		),
		deleteOldShortLinkCreations: new DeleteOldShortLinkCreations(creations, clock, logger),
		findOwnersOfShortLinks: new FindOwnersOfShortLinks(links),
		getShortLink: new GetShortLink(links),
		listShortLinks: new ListShortLinks(links),
		listShortLinkOwners: new ListShortLinkOwners(links),
		proposeShortLinkCode: new ProposeShortLinkCode(random),
	};
}
