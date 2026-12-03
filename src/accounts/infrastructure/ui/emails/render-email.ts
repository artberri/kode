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

interface Content {
	readonly subject: string;
	/** The opening paragraphs; the first is also the inbox preview. */
	readonly opening: readonly [string, ...string[]];
	readonly button: string;
	readonly code?: string;
}

type CodeKind = Exclude<EmailMessage["kind"], "no-account">;

/** The copy of each kind that carries a code, called when rendering so it follows the language. */
const WITH_CODE: Record<CodeKind, () => Omit<Content, "code">> = {
	"sign-up": () => ({
		subject: m.email_sign_up_subject(),
		opening: [m.email_sign_up_opening()],
		button: m.email_button_create_account(),
	}),
	"sign-in": () => ({
		subject: m.email_sign_in_subject(),
		opening: [m.email_sign_in_opening()],
		button: m.email_button_sign_in(),
	}),
	"sign-in-existing": () => ({
		subject: m.email_sign_in_subject(),
		opening: [m.email_sign_in_existing_opening(), m.email_sign_in_existing_next()],
		button: m.email_button_sign_in(),
	}),
};

function contentOf(message: EmailMessage): Content {
	if (message.kind === "no-account") {
		return {
			subject: m.email_no_account_subject(),
			opening: [m.email_no_account_opening(), m.email_no_account_next()],
			button: m.email_button_create_account(),
		};
	}
	return { ...WITH_CODE[message.kind](), code: message.code };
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

function renderText(content: Content, url: string): string {
	const blocks = [
		m.email_greeting(),
		...content.opening,
		`${content.button}:\n${url}`,
		...(content.code === undefined
			? []
			: [`${m.email_code_intro()}\n${content.code}`, m.email_expiry()]),
		m.email_ignore(),
		`--\n${m.email_no_reply()}\nKODE.eus`,
	];
	return `${blocks.join("\n\n")}\n`;
}

function paragraph(text: string, style = `color:${COLOR.ink};`): string {
	return `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;${style}">${escapeHtml(text)}</p>`;
}

function renderHtml(content: Content, url: string): string {
	const href = escapeHtml(url);
	const code =
		content.code === undefined
			? ""
			: `${paragraph(m.email_code_intro())}
<p style="margin:0 0 16px;padding:16px;background:${COLOR.surface};border:2px solid ${COLOR.ink};border-radius:22px;text-align:center;font-family:${MONO_FONT};font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.3em;text-indent:0.3em;color:${COLOR.ink};">${escapeHtml(content.code)}</p>
${paragraph(m.email_expiry(), `color:${COLOR.inkMuted};`)}`;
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
<div data-preheader style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(content.opening[0])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLOR.surface};">
<tr><td align="center" style="padding:24px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 8px 16px;font-family:${BODY_FONT};font-size:26px;line-height:1;font-weight:800;letter-spacing:-0.03em;color:${COLOR.ink};">KODE<span style="color:${COLOR.violet};font-size:18px;">.eus</span></td></tr>
<tr><td style="padding:36px 30px;background:${COLOR.raised};border:2.5px solid ${COLOR.ink};border-radius:30px;font-family:${BODY_FONT};">
<p style="margin:0 0 16px;font-size:22px;line-height:1.2;font-weight:800;color:${COLOR.ink};">${escapeHtml(m.email_greeting())}</p>
${content.opening.map((line) => paragraph(line)).join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;">
<tr><td style="background:${COLOR.lilac};border:2.5px solid ${COLOR.ink};border-radius:999px;">
<a href="${href}" style="display:inline-block;padding:16px 28px;font-family:${BODY_FONT};font-size:17px;line-height:1.2;font-weight:700;color:${COLOR.ink};text-decoration:none;">${escapeHtml(content.button)}</a>
</td></tr>
</table>
${paragraph(m.email_link_fallback(), `color:${COLOR.inkMuted};font-size:14px;`)}
<p style="margin:0 0 24px;font-size:14px;line-height:1.45;color:${COLOR.violet};word-break:break-all;">${href}</p>
${code}
<p style="margin:0;padding-top:16px;border-top:2px solid ${COLOR.line};font-size:14px;line-height:1.45;color:${COLOR.inkMuted};">${escapeHtml(m.email_ignore())}</p>
</td></tr>
<tr><td style="padding:16px 8px 0;font-family:${BODY_FONT};font-size:13px;line-height:1.3;color:${COLOR.inkSubtle};">${escapeHtml(m.email_no_reply())}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

/**
 * Writes an email of the given kind, in Basque, with its link put on the dashboard's origin. The
 * code goes in the body only, never in the subject or the inbox preview.
 */
export function renderEmail(message: EmailMessage, appOrigin: string): RenderedEmail {
	const content = contentOf(message);
	const url = absoluteLink(message.link, appOrigin);
	return {
		subject: content.subject,
		text: renderText(content, url),
		html: renderHtml(content, url),
	};
}
