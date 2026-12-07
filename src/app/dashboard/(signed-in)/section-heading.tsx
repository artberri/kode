/** A section page's heading, its only content until the section's epic fills it. */
export function SectionHeading({ children }: { readonly children: string }) {
	return (
		<h1 className="m-0 font-display text-[length:clamp(32px,4vw,var(--text-display-lg))] leading-(--text-display-lg--line-height) font-extrabold tracking-(--text-display-lg--letter-spacing)">
			{children}
		</h1>
	);
}
