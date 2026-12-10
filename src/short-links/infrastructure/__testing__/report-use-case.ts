import { ReportShortLink } from "../../application/report-short-link";
import type { shortLinkDependencies } from "./dependencies";

/** The report use case, built by hand from the fakes, as the container will build it. */
export function reportShortLinkUseCase({
	links,
	reports,
	botCheck,
	reportLimiter,
	clock,
	logger,
}: ReturnType<typeof shortLinkDependencies>) {
	return new ReportShortLink(links, reports, botCheck, reportLimiter, clock, logger);
}
