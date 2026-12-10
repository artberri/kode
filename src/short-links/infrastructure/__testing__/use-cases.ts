import { CreateShortLink } from "../../application/create-short-link";
import { EditShortLink } from "../../application/edit-short-link";
import type { shortLinkDependencies } from "./dependencies";

// For the short-links slice's tests, beside the fakes in `dependencies.ts`.

/** Every short-link use case, built by hand from the fakes, as the container will build them. */
export function shortLinkUseCases({
	links,
	directory,
	random,
	clock,
	logger,
}: ReturnType<typeof shortLinkDependencies>) {
	return {
		createShortLink: new CreateShortLink(links, directory, random, clock, logger),
		editShortLink: new EditShortLink(links, directory, clock, logger),
	};
}
