import type { CurrentSession } from "@/accounts/application/current-session";
import type { CookieJar } from "@/accounts/infrastructure/web/cookie-jar";
import { guardDashboard } from "@/accounts/infrastructure/web/session-handlers";
import type { Clock } from "@/shared/building-blocks";

// A person's data export (GDPR Art. 15 and 20), put together here because each slice holds its own
// part: the accounts slice gives the account and its sessions, and short links and bio pages will
// add theirs as parts of their own, without changing the others.

/** One slice's part of the export: the top-level keys it adds for an account. */
export type ExportPart = (accountId: string) => Promise<Readonly<Record<string, unknown>>>;

/** Where the settings page's download link points, on the app host. */
export const EXPORT_PATH = "/ezarpenak/esportatu";

/** The time zone dates are shown in: KODE's people are in the Basque Country. */
export const TIME_ZONE = "Europe/Madrid";

/** The export's file name, for the day it was made: `kode-datuak-2026-12-07.json`. */
export function exportFileName(exportedAt: Date): string {
	// en-CA writes dates as YYYY-MM-DD.
	const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(exportedAt);
	return `kode-datuak-${day}.json`;
}

/**
 * The account's data, `exportedAt` first, then each part's keys in order. Two parts with the same
 * key throw, so neither quietly hides the other's data.
 */
export async function assembleExport(
	accountId: string,
	exportedAt: Date,
	parts: readonly ExportPart[],
): Promise<Readonly<Record<string, unknown>>> {
	const assembled: Record<string, unknown> = { exportedAt };
	const results = await Promise.all(parts.map(async (part) => await part(accountId)));
	for (const result of results) {
		for (const [key, value] of Object.entries(result)) {
			if (Object.hasOwn(assembled, key)) {
				throw new Error(`Two parts of the data export hold ${key}`);
			}
			assembled[key] = value;
		}
	}
	return assembled;
}

/**
 * Answers a request for the export: the signed-in account's data as a JSON file to download, or a
 * browser that isn't signed in sent to sign in, with nothing of anyone's.
 */
export async function handleExport(
	currentSession: Pick<CurrentSession, "execute">,
	cookies: Pick<CookieJar, "get">,
	clock: Clock,
	parts: readonly ExportPart[],
): Promise<Response> {
	const guard = await guardDashboard(currentSession, cookies);
	if (guard.status === "signed-out") {
		// 303, as the sign-out route answers: the browser follows it with a GET.
		return new Response(null, { status: 303, headers: { Location: guard.redirectTo } });
	}
	const exportedAt = clock.now();
	const data = await assembleExport(guard.session.accountId, exportedAt, parts);
	return new Response(JSON.stringify(data, null, "\t"), {
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Content-Disposition": `attachment; filename="${exportFileName(exportedAt)}"`,
			// Personal data: no browser or proxy keeps a copy.
			"Cache-Control": "no-store",
		},
	});
}
