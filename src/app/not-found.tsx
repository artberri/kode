import type { Metadata } from "next";

import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";
import { Logo } from "@/shared/ui/logo";

import { LostQr } from "./lost-qr";

// The one 404 page of both hosts (`ArbelaEzDago`): any path no route matches, and every
// `notFound()`, such as another account's link. It renders in the root layout only, without the
// dashboard's shell, and has a single way out. Next.js answers it with a 404 and adds `noindex`.

export function generateMetadata(): Metadata {
	return { title: m.not_found_title() };
}

const FOUR =
	"font-display text-[length:clamp(96px,16vw,176px)] leading-none font-extrabold tracking-[-0.06em]";

export default function NotFound() {
	return (
		<div className="flex min-h-screen flex-col px-space-4 pt-space-7 pb-space-8 sm:px-14 sm:pt-8 sm:pb-14">
			<header className="flex items-center">
				<Logo size={34} />
			</header>
			<main className="flex flex-1 flex-col items-center justify-center gap-[22px] py-space-8 text-center">
				{/* Decoration: the eyebrow under it says "404" in words. */}
				<div aria-hidden="true" className="flex items-center gap-3.5">
					<span className={FOUR}>4</span>
					<LostQr className="size-[clamp(92px,15vw,170px)] flex-none -rotate-8" />
					<span className={FOUR}>4</span>
				</div>
				<p className="m-0 font-display text-eyebrow text-violet uppercase">
					{m.not_found_eyebrow()}
				</p>
				<h1 className="m-0 max-w-[820px] font-display text-[length:clamp(26px,3vw,32px)] leading-[1.25] font-extrabold tracking-[-0.03em]">
					{m.not_found_title_lead()}{" "}
					<span className="text-violet underline decoration-wave decoration-wavy decoration-3 underline-offset-[7px] [text-decoration-skip-ink:none]">
						{m.not_found_title_highlight()}
					</span>
				</h1>
				<p className="m-0 max-w-[560px] text-lead leading-(--text-lead--line-height) text-ink-muted">
					{m.not_found_lead()}
				</p>
				{/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- a full page load: "/" is a different page on each host, and the 404 renders on both */}
				<a
					href="/"
					className="mt-1.5 inline-flex min-h-12 items-center gap-2.5 rounded-pill border-firm border-ink bg-ink px-[22px] text-[15px] font-bold text-on-ink no-underline hover:-translate-y-px focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet motion-reduce:transform-none"
				>
					<Icon name="home" size={18} />
					{m.not_found_home()}
				</a>
			</main>
		</div>
	);
}
