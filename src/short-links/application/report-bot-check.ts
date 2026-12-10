/** What the bot check found: passed, or failed with the provider's error code when it gave one. */
export type ReportBotCheckResult =
	| { readonly passed: true }
	| { readonly passed: false; readonly code?: string };

/**
 * Tells whether a report came from a person: it checks the token the form's challenge gave the
 * browser (docs/decisions/0026-turnstile-bot-check.md).
 */
export abstract class ReportBotCheck {
	/** Checks `token`, which the form posted, for the request that came from `ip`, if known. */
	abstract verify(token: string, ip?: string): Promise<ReportBotCheckResult>;
}
