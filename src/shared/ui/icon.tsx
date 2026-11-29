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
	/** QR content types. */
	| "text"
	| "phone"
	| "chat"
	| "sms"
	| "mail"
	| "wifi"
	| "contact"
	| "calendar"
	| "pin";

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
};

export interface IconProps {
	readonly name: IconName;
	/** In px. Default 22. */
	readonly size?: number;
	readonly strokeWidth?: number;
	/** Accessible name; leave it out when the icon sits next to text, which then carries the meaning. */
	readonly label?: string;
	readonly className?: string;
}

/** Inline stroke icons on a 24px grid, drawn in `currentColor`. */
export function Icon({ name, size = 22, strokeWidth = 2.4, label, className }: IconProps) {
	const named = label !== undefined && label !== "";
	return (
		<svg
			className={["block flex-none", className].filter(Boolean).join(" ")}
			viewBox="0 0 24 24"
			width={size}
			height={size}
			fill="none"
			stroke="currentColor"
			strokeWidth={strokeWidth}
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
