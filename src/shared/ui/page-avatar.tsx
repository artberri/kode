import { Icon } from "./icon";

/**
 * A bio page's avatar: its name's first letter on `lilac`, or a dashed circle with a plus for a
 * page still to make. Decorative: the text beside it names the page.
 */
export function PageAvatar({ name }: { readonly name?: string }) {
	return name === undefined ? (
		<span
			aria-hidden="true"
			className="inline-flex size-9 flex-none items-center justify-center rounded-pill border-2 border-dashed border-ink"
		>
			<Icon name="plus" size={18} />
		</span>
	) : (
		<span
			aria-hidden="true"
			className="inline-flex size-9 flex-none items-center justify-center rounded-pill border-firm border-ink bg-lilac font-display text-[14px] font-extrabold"
		>
			{name.slice(0, 1).toUpperCase()}
		</span>
	);
}
