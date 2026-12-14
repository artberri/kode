import { Icon } from "@/shared/ui/icon";

/** The link above a page under Laburdurak, back to where it came from. */
export function BackLink({ href, children }: { readonly href: string; readonly children: string }) {
	return (
		<a
			href={href}
			className="inline-flex items-center gap-2 self-start text-[15px] font-bold text-ink no-underline hover:text-violet focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet"
		>
			<Icon name="arrow-left" size={18} />
			{children}
		</a>
	);
}
