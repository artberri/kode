import type { ReactNode } from "react";

export interface DisclosureProps {
	/** A noun for what is inside: "Lana", "Helbidea". */
	readonly title: string;
	/** Open on first render; the person opens and closes it after that. */
	readonly defaultOpen?: boolean;
	readonly children: ReactNode;
	readonly className?: string;
}

const SIGN =
	"flex size-7 flex-none items-center justify-center rounded-full border-firm border-ink " +
	"group-open:bg-ink group-open:text-on-ink";

/**
 * A row that opens to show optional fields: a plus in an ink circle and a title, between `line`
 * hairlines. A native `<details>`, so Enter and Space open it and screen readers say whether it is
 * open; closed, its fields stay mounted and keep their values.
 */
export function Disclosure({ title, defaultOpen = false, children, className }: DisclosureProps) {
	return (
		<details
			// Only the first render: after that the browser owns the open state.
			open={defaultOpen}
			className={["group border-t-soft border-line last-of-type:border-b-soft", className]
				.filter(Boolean)
				.join(" ")}
		>
			<summary className="flex min-h-14 cursor-pointer list-none items-center gap-space-3 font-bold text-ink [&::-webkit-details-marker]:hidden">
				<span aria-hidden="true" className={SIGN}>
					<svg
						viewBox="0 0 24 24"
						width={14}
						height={14}
						fill="none"
						stroke="currentColor"
						strokeWidth={3}
						strokeLinecap="round"
						className="block"
					>
						<path d="M5 12 H19" />
						<path d="M12 5 V19" className="group-open:hidden" />
					</svg>
				</span>
				{title}
			</summary>
			<div className="flex flex-col gap-space-5 pt-space-1 pb-space-6">{children}</div>
		</details>
	);
}
