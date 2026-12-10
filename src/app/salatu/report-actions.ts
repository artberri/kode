"use server";

import { headers } from "next/headers";

import { runWithContext } from "@/shared/observability";
import { ReportShortLink } from "@/short-links/application/report-short-link";
import {
	handleReport,
	type ReportFormState,
} from "@/short-links/infrastructure/web/report-handler";

import { reportContainer } from "./container";

/** The Server Action the report form posts to: its handler runs in a fresh log context with this request's container. */
export async function reportShortLink(
	_previous: ReportFormState,
	form: FormData,
): Promise<ReportFormState> {
	return await runWithContext(
		async () =>
			await handleReport(reportContainer().get(ReportShortLink), form, await headers()),
	);
}
