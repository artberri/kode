export type IconName =
	| "link"
	| "download"
	| "warning"
	| "check"
	| "error"
	| "none"
	| "scan"
	| "chevron-down"
	| "plus"
	/** Dashboard: Tabler Icons' outline set. */
	| "home"
	| "pencil"
	| "chart"
	| "settings"
	| "logout"
	| "selector"
	| "external-link"
	| "arrow-left"
	| "trash"
	| "pause"
	| "short-link"
	| "copy"
	| "dots"
	| "search"
	| "play"
	| "arrow-right"
	| "qr-code"
	/** QR content types. */
	| "text"
	| "phone"
	| "chat"
	| "sms"
	| "mail"
	| "wifi"
	| "contact"
	| "calendar"
	| "pin"
	| "share"
	/** Social networks: Tabler Icons' outline brand set, drawn at 2px. */
	| "brand-instagram"
	| "brand-tiktok"
	| "brand-youtube"
	| "brand-x"
	| "brand-facebook"
	| "brand-linkedin"
	| "brand-mastodon"
	| "brand-bluesky"
	| "brand-telegram"
	| "brand-twitch";

const PATHS: Record<IconName, readonly string[]> = {
	link: [
		"M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1",
		"M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1",
	],
	download: ["M12 4 V15", "M7 10.5 L12 15.5 L17 10.5", "M5 20 H19"],
	warning: ["M12 3 L22 20 H2 Z", "M12 10 V14", "M12 17 V17.5"],
	check: ["M5 12.5 L10 17 L19 7"],
	error: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18", "M12 8 V13", "M12 16.5 V17"],
	none: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18", "M5.6 18.4 L18.4 5.6"],
	scan: [
		"M4 8V5a1 1 0 0 1 1-1h3",
		"M16 4h3a1 1 0 0 1 1 1v3",
		"M20 16v3a1 1 0 0 1-1 1h-3",
		"M8 20H5a1 1 0 0 1-1-1v-3",
		"M7 12 H17",
	],
	"chevron-down": ["M6 9 L12 15 L18 9"],
	plus: ["M12 5 V19", "M5 12 H19"],
	// Tabler Icons 3.24.0 (MIT, © Paweł Kuna), outline set: home, pencil, chart-bar, settings,
	// logout, selector, external-link, arrow-left, trash, player-pause, link (as short-link), copy,
	// dots, search, player-play and arrow-right. See ASSETS.md.
	home: [
		"M5 12l-2 0l9 -9l9 9l-2 0",
		"M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7",
		"M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
	],
	pencil: ["M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4", "M13.5 6.5l4 4"],
	chart: [
		"M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M4 20h14",
	],
	settings: [
		"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z",
		"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
	],
	logout: [
		"M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2",
		"M9 12h12l-3 -3",
		"M18 15l3 -3",
	],
	selector: ["M8 9l4 -4l4 4", "M16 15l-4 4l-4 -4"],
	"external-link": [
		"M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6",
		"M11 13l9 -9",
		"M15 4h5v5",
	],
	"arrow-left": ["M5 12l14 0", "M5 12l6 6", "M5 12l6 -6"],
	trash: [
		"M4 7l16 0",
		"M10 11l0 6",
		"M14 11l0 6",
		"M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12",
		"M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3",
	],
	pause: [
		"M6 5m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z",
		"M14 5m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z",
	],
	"short-link": [
		"M9 15l6 -6",
		"M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464",
		"M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463",
	],
	copy: [
		"M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z",
		"M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1",
	],
	dots: [
		"M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
		"M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
		"M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0",
	],
	search: ["M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0", "M21 21l-6 -6"],
	play: ["M7 4v16l13 -8z"],
	"arrow-right": ["M5 12l14 0", "M13 18l6 -6", "M13 6l6 6"],
	"qr-code": [
		"M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M7 17l0 .01",
		"M14 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M7 7l0 .01",
		"M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z",
		"M17 7l0 .01",
		"M14 14l3 0",
		"M20 14l0 .01",
		"M14 14l0 3",
		"M14 20l3 0",
		"M17 17l3 0",
		"M20 17l0 3",
	],
	text: ["M5 6 H19", "M5 10 H19", "M5 14 H15", "M5 18 H12"],
	phone: [
		"M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z",
	],
	chat: ["M4 20l1.3-3.9A8 8 0 1 1 8 18.8z", "M9 12h.01", "M12 12h.01", "M15 12h.01"],
	sms: ["M4 5h16v11H9l-5 4z", "M8 9 H16", "M8 12 H13"],
	mail: ["M3.5 6h17v12h-17z", "M3.5 6l8.5 7 8.5-7"],
	wifi: [
		"M2.5 9a14 14 0 0 1 19 0",
		"M5.5 12.5a9.5 9.5 0 0 1 13 0",
		"M8.5 16a5 5 0 0 1 7 0",
		"M12 19.5h.01",
	],
	contact: [
		"M4 4h16v16H4z",
		"M12 11.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5z",
		"M7.5 17a4.5 4.5 0 0 1 9 0",
	],
	calendar: ["M4 6h16v14H4z", "M4 10 H20", "M8 3.5 V7.5", "M16 3.5 V7.5"],
	pin: [
		"M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z",
		"M12 12a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5z",
	],
	share: [
		"M7 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0z",
		"M22 5.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0z",
		"M22 18.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0z",
		"M6.8 11 L17.2 6.6",
		"M6.8 13 L17.2 17.4",
	],
	// Tabler Icons 3.24.0 (MIT, © Paweł Kuna), outline brand set: see ASSETS.md.
	"brand-instagram": [
		"M4 8a4 4 0 0 1 4 -4h8a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4z",
		"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0",
		"M16.5 7.5v.01",
	],
	"brand-tiktok": [
		"M21 7.917v4.034a9.948 9.948 0 0 1 -5 -1.951v4.5a6.5 6.5 0 1 1 -8 -6.326v4.326a2.5 2.5 0 1 0 4 2v-11.5h4.083a6.005 6.005 0 0 0 4.917 4.917z",
	],
	"brand-youtube": [
		"M2 8a4 4 0 0 1 4 -4h12a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-12a4 4 0 0 1 -4 -4v-8z",
		"M10 9l5 3l-5 3z",
	],
	"brand-x": ["M4 4l11.733 16h4.267l-11.733 -16z", "M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"],
	"brand-facebook": ["M7 10v4h3v7h4v-7h3l1 -4h-4v-2a1 1 0 0 1 1 -1h3v-4h-3a5 5 0 0 0 -5 5v2h-3"],
	"brand-linkedin": [
		"M8 11v5",
		"M8 8v.01",
		"M12 16v-5",
		"M16 16v-3a2 2 0 1 0 -4 0",
		"M3 7a4 4 0 0 1 4 -4h10a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4z",
	],
	"brand-mastodon": [
		"M18.648 15.254c-1.816 1.763 -6.648 1.626 -6.648 1.626a18.262 18.262 0 0 1 -3.288 -.256c1.127 1.985 4.12 2.81 8.982 2.475c-1.945 2.013 -13.598 5.257 -13.668 -7.636l-.026 -1.154c0 -3.036 .023 -4.115 1.352 -5.633c1.671 -1.91 6.648 -1.666 6.648 -1.666s4.977 -.243 6.648 1.667c1.329 1.518 1.352 2.597 1.352 5.633s-.456 4.074 -1.352 4.944z",
		"M12 11.204v-2.926c0 -1.258 -.895 -2.278 -2 -2.278s-2 1.02 -2 2.278v4.722m4 -4.722c0 -1.258 .895 -2.278 2 -2.278s2 1.02 2 2.278v4.722",
	],
	"brand-bluesky": [
		"M6.335 5.144c-1.654 -1.199 -4.335 -2.127 -4.335 .826c0 .59 .35 4.953 .556 5.661c.713 2.463 3.13 2.75 5.444 2.369c-4.045 .665 -4.889 3.208 -2.667 5.41c1.03 1.018 1.913 1.59 2.667 1.59c2 0 3.134 -2.769 3.5 -3.5c.333 -.667 .5 -1.167 .5 -1.5c0 .333 .167 .833 .5 1.5c.366 .731 1.5 3.5 3.5 3.5c.754 0 1.637 -.571 2.667 -1.59c2.222 -2.203 1.378 -4.746 -2.667 -5.41c2.314 .38 4.73 .094 5.444 -2.369c.206 -.708 .556 -5.072 .556 -5.661c0 -2.953 -2.68 -2.025 -4.335 -.826c-2.293 1.662 -4.76 5.048 -5.665 6.856c-.905 -1.808 -3.372 -5.194 -5.665 -6.856z",
	],
	"brand-telegram": ["M15 10l-4 4l6 6l4 -16l-18 7l4 2l2 6l3 -4"],
	"brand-twitch": [
		"M4 5v11a1 1 0 0 0 1 1h2v4l4 -4h5.584c.266 0 .52 -.105 .707 -.293l2.415 -2.414c.187 -.188 .293 -.442 .293 -.708v-8.585a1 1 0 0 0 -1 -1h-14a1 1 0 0 0 -1 1z",
		"M16 8l0 4",
		"M12 8l0 4",
	],
};

export interface IconProps {
	readonly name: IconName;
	/** In px. Default 22. */
	readonly size?: number;
	/** Default 2.4, or 2 for the `brand-*` icons, as Tabler draws them. */
	readonly strokeWidth?: number;
	/** Accessible name; leave it out when the icon sits next to text, which then carries the meaning. */
	readonly label?: string;
	readonly className?: string;
}

/** Inline stroke icons on a 24px grid, drawn in `currentColor`. */
export function Icon({ name, size = 22, strokeWidth, label, className }: IconProps) {
	const stroke = strokeWidth ?? (name.startsWith("brand-") ? 2 : 2.4);
	const named = label !== undefined && label !== "";
	return (
		<svg
			className={["block flex-none", className].filter(Boolean).join(" ")}
			viewBox="0 0 24 24"
			width={size}
			height={size}
			fill="none"
			stroke="currentColor"
			strokeWidth={stroke}
			strokeLinecap="round"
			strokeLinejoin="round"
			role={named ? "img" : undefined}
			aria-label={named ? label : undefined}
			aria-hidden={named ? undefined : true}
		>
			{PATHS[name].map((d) => (
				<path key={d} d={d} />
			))}
		</svg>
	);
}
