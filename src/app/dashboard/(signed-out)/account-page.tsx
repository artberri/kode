import type { ReactNode } from "react";

import { Stamp } from "@/shared/ui/stamp";

import { COLUMN } from "../../column";

interface AccountPageProps {
	/** The top of the left column: the eyebrow and the heading. */
	readonly heading: ReactNode;
	/** The rest of the left column: what to do, and why. */
	readonly details: ReactNode;
	/** The card's contents: the form, and the link to the other page. */
	readonly children: ReactNode;
	/** The words of a stamp over the card's top-right corner, if the page has one. */
	readonly stamp?: string;
}

/**
 * A sign-up, sign-in or code page: the heading and the details on the left, the form's card on the
 * right. On a phone the card comes right after the heading, so the form is in reach without
 * scrolling past the details.
 */
export function AccountPage({ heading, details, children, stamp }: AccountPageProps) {
	return (
		<main
			className={`${COLUMN} grid flex-1 grid-cols-1 content-center gap-y-space-9 pt-space-9 pb-[96px] lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-x-[72px] lg:gap-y-[22px]`}
		>
			<div className="flex min-w-0 flex-col gap-[22px] lg:col-start-1 lg:row-start-1 lg:self-end">
				{heading}
			</div>
			<div className="relative w-full min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-[520px] lg:self-center">
				{stamp !== undefined && (
					<div className="absolute -top-[44px] -right-1 z-10 lg:-right-[28px]">
						<Stamp>{stamp}</Stamp>
					</div>
				)}
				<div className="flex flex-col gap-space-6 rounded-xl border-firm border-ink bg-surface-raised p-space-6 sm:p-space-8">
					{children}
				</div>
			</div>
			<div className="flex min-w-0 flex-col gap-[22px] lg:col-start-1 lg:row-start-2 lg:self-start">
				{details}
			</div>
		</main>
	);
}

/** An eyebrow over the heading. */
export function Eyebrow({ children }: { readonly children: ReactNode }) {
	return <p className="m-0 font-display text-eyebrow text-violet uppercase">{children}</p>;
}

/** The page's heading, its last words violet with the wave under them. */
export function AccountHeading({
	lead,
	highlight,
}: {
	readonly lead: string;
	readonly highlight: string;
}) {
	return (
		<h1 className="m-0 mb-1.5 font-display text-[length:clamp(36px,4.4vw,56px)] leading-[1.2] font-extrabold tracking-[-0.035em]">
			{lead}{" "}
			<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-4 underline-offset-[10px]">
				{highlight}
			</span>
		</h1>
	);
}

/** The line under the card's form that leads to the other page. */
export function OtherPage({
	question,
	link,
	href,
}: {
	readonly question: string;
	readonly link: string;
	readonly href: string;
}) {
	return (
		<p className="m-0 border-t-soft border-line pt-space-5 text-[15px] text-ink-muted">
			{question}{" "}
			<a href={href} className="font-bold text-ink hover:text-violet">
				{link}
			</a>
		</p>
	);
}
