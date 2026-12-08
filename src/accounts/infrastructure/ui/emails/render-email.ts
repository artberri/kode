import { m } from "@/shared/i18n/paraglide/messages";

import type { EmailMessage } from "../../../application/email-sender";

/** An email as the provider sends it: a subject, a plain-text part and an HTML part. */
export interface RenderedEmail {
	readonly subject: string;
	readonly text: string;
	readonly html: string;
}

// The design tokens the email uses, copied from the @theme in src/app/globals.css: mail clients
// read no stylesheet, so every style is inline. No web fonts and no images, which clients block
// and which would be a request to kode.eus on opening (docs/decisions/0009-cloudflare-email-sending.md).
const COLOR = {
	surface: "#fbf5ff",
	raised: "#ffffff",
	ink: "#2a1740",
	inkMuted: "#5b4a70",
	inkSubtle: "#6b5a80",
	line: "#e4d8f7",
	violet: "#6b3fa8",
	lilac: "#cdb8ff",
} as const;
const BODY_FONT =
	"-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

/**
 * What the email asks the reader to do: type a code in the browser that asked for it, follow a
 * link with a button, or nothing, when it only tells them something. An email never offers both a
 * code and a link (docs/decisions/0025-sign-in-by-code-only.md).
 */
type Action =
	| { readonly kind: "code"; readonly intro: string; readonly code: string }
	| { readonly kind: "link"; readonly button: string; readonly url: string }
	| { readonly kind: "none" };

interface Content {
	readonly subject: string;
	/**
	 * The paragraphs before the action; the first is also the inbox preview. With none, the action's
	 * own first line opens the email and previews it, so an email with no action has at least one.
	 */
	readonly opening: readonly string[];
	readonly action: Action;
}

type CodeKind = Exclude<EmailMessage["kind"], "no-account" | "email-change-taken" | "goodbye">;

/** The copy of each kind that carries a code, called when rendering so it follows the language. */
const WITH_CODE: Record<CodeKind, () => Omit<Content, "action"> & { readonly codeIntro: string }> =
	{
		"sign-up": () => ({
			subject: m.email_sign_up_subject(),
			opening: [m.email_sign_up_opening()],
			codeIntro: m.email_sign_up_code_intro(),
		}),
		"sign-in": () => ({
			subject: m.email_sign_in_subject(),
			opening: [m.email_sign_in_opening()],
			codeIntro: m.email_code_intro(),
		}),
		"sign-in-existing": () => ({
			subject: m.email_sign_in_subject(),
			opening: [m.email_sign_in_existing_opening(), m.email_sign_in_existing_next()],
			codeIntro: m.email_code_intro(),
		}),
		reauthentication: () => ({
			subject: m.email_reauthentication_subject(),
			opening: [],
			codeIntro: m.email_reauthentication_code_intro(),
		}),
		"email-change": () => ({
			subject: m.email_email_change_subject(),
			opening: [m.email_email_change_opening()],
			codeIntro: m.email_email_change_code_intro(),
		}),
	};

/** The inbox preview: the first opening paragraph, or the action's first line. */
function previewOf({ opening, action }: Content): string {
	if (opening[0] !== undefined) {
		return opening[0];
	}
	return action.kind === "code" ? action.intro : action.kind === "link" ? action.button : "";
}

function contentOf(message: EmailMessage, appOrigin: string): Content {
	if (message.kind === "no-account") {
		return {
			subject: m.email_no_account_subject(),
			opening: [m.email_no_account_opening(), m.email_no_account_next()],
			action: {
				kind: "link",
				button: m.email_button_create_account(),
				url: absoluteLink(message.link, appOrigin),
			},
		};
	}
	if (message.kind === "email-change-taken") {
		return {
			subject: m.email_email_change_taken_subject(),
			opening: [m.email_email_change_taken_opening(), m.email_email_change_taken_next()],
			action: { kind: "none" },
		};
	}
	if (message.kind === "goodbye") {
		return {
			subject: m.email_goodbye_subject(),
			opening: [m.email_goodbye_opening(), m.email_goodbye_next()],
			action: { kind: "none" },
		};
	}
	const { codeIntro, ...content } = WITH_CODE[message.kind]();
	return { ...content, action: { kind: "code", intro: codeIntro, code: message.code } };
}

/**
 * The link on the dashboard's origin. The message carries a path, and only a path: anything that
 * could name another host is refused, so no input can point an email's link elsewhere.
 */
function absoluteLink(path: string, appOrigin: string): string {
	if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
		throw new Error("An email's link must be a path on the app origin");
	}
	return `${new URL(appOrigin).origin}${path}`;
}

function escapeHtml(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

/**
 * The line telling a reader who asked for nothing to ignore the email, for every email but the
 * goodbye: the account is already gone, so there is nothing left to ignore.
 */
function ignoreLines(message: EmailMessage): readonly string[] {
	return message.kind === "goodbye" ? [] : [m.email_ignore()];
}

function renderText({ opening, action }: Content, ignore: readonly string[]): string {
	const blocks = [
		m.email_greeting(),
		...opening,
		...actionText(action),
		...ignore,
		`--\n${m.email_no_reply()}\nKODE.eus`,
	];
	return `${blocks.join("\n\n")}\n`;
}

/** The action's blocks in the plain-text part. */
function actionText(action: Action): readonly string[] {
	if (action.kind === "link") {
		return [`${action.button}:\n${action.url}`];
	}
	return action.kind === "code" ? [`${action.intro}\n${action.code}`, m.email_expiry()] : [];
}

/** The action's part of the HTML body. */
function actionHtml(action: Action): string {
	if (action.kind === "link") {
		return linkHtml(action.button, action.url);
	}
	return action.kind === "code" ? codeHtml(action.intro, action.code) : "";
}

function paragraph(text: string, style = `color:${COLOR.ink};`): string {
	return `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;${style}">${escapeHtml(text)}</p>`;
}

/** The code in a box, with what to do with it and how long it lasts. */
function codeHtml(intro: string, code: string): string {
	return `${paragraph(intro)}
<p style="margin:0 0 16px;padding:16px;background:${COLOR.surface};border:2px solid ${COLOR.ink};border-radius:22px;text-align:center;font-family:${MONO_FONT};font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.3em;text-indent:0.3em;color:${COLOR.ink};">${escapeHtml(code)}</p>
${paragraph(m.email_expiry(), `color:${COLOR.inkMuted};`)}`;
}

/** The button, and the link to copy for a client that won't follow it. */
function linkHtml(button: string, url: string): string {
	const href = escapeHtml(url);
	return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
<tr><td style="background:${COLOR.lilac};border:2.5px solid ${COLOR.ink};border-radius:999px;">
<a href="${href}" style="display:inline-block;padding:16px 28px;font-family:${BODY_FONT};font-size:17px;line-height:1.2;font-weight:700;color:${COLOR.ink};text-decoration:none;">${escapeHtml(button)}</a>
</td></tr>
</table>
${paragraph(m.email_link_fallback(), `color:${COLOR.inkMuted};font-size:14px;`)}
<p style="margin:0 0 24px;font-size:14px;line-height:1.45;color:${COLOR.violet};word-break:break-all;">${href}</p>`;
}

function renderHtml(content: Content, ignore: readonly string[]): string {
	const { action } = content;
	return `<!doctype html>
<html lang="eu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.surface};">
<div data-preheader style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(previewOf(content))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLOR.surface};">
<tr><td align="center" style="padding:24px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 8px 16px;font-family:${BODY_FONT};font-size:26px;line-height:1;font-weight:800;letter-spacing:-0.03em;color:${COLOR.ink};">KODE<span style="color:${COLOR.violet};font-size:18px;">.eus</span></td></tr>
<tr><td style="padding:36px 30px;background:${COLOR.raised};border:2.5px solid ${COLOR.ink};border-radius:30px;font-family:${BODY_FONT};">
<p style="margin:0 0 16px;font-size:22px;line-height:1.2;font-weight:800;color:${COLOR.ink};">${escapeHtml(m.email_greeting())}</p>
${content.opening.map((line) => paragraph(line)).join("\n")}
${actionHtml(action)}
${ignore.map((line) => `<p style="margin:0;padding-top:16px;border-top:2px solid ${COLOR.line};font-size:14px;line-height:1.45;color:${COLOR.inkMuted};text-align:center;">${escapeHtml(line)}</p>`).join("\n")}
</td></tr>
<tr><td align="center" style="padding:16px 8px 0;font-family:${BODY_FONT};font-size:13px;line-height:1.3;color:${COLOR.inkSubtle};text-align:center;">${escapeHtml(m.email_no_reply())}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

/**
 * Writes an email of the given kind, in Basque: a code, in the body only, never in the subject or
 * the inbox preview, or else a link put on the dashboard's origin.
 */
export function renderEmail(message: EmailMessage, appOrigin: string): RenderedEmail {
	const content = contentOf(message, appOrigin);
	const ignore = ignoreLines(message);
	return {
		subject: content.subject,
		text: renderText(content, ignore),
		html: renderHtml(content, ignore),
	};
}
