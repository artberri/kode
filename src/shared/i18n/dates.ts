/** The time zone dates are shown in: KODE's people are in the Basque Country. */
export const TIME_ZONE = "Europe/Madrid";

/** A date as Basque writes it in figures, in the Basque Country's time zone: 2026/12/07. */
export function basqueDate(date: Date): string {
	return new Intl.DateTimeFormat("eu", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		timeZone: TIME_ZONE,
	}).format(date);
}
