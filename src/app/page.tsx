import type { Metadata } from "next";

import { QrGenerator } from "@/qr-code/infrastructure/ui/qr-generator";
import { m } from "@/shared/i18n/paraglide/messages";
import { Logo } from "@/shared/ui/logo";

import { COLUMN } from "./column";
import { Hero } from "./hero";

export function generateMetadata(): Metadata {
	return {
		// The layout's "%s · KODE" template only reaches child segments, so this page names KODE itself.
		title: { absolute: m.home_title() },
		description: m.home_description(),
	};
}

const SOURCE_URL = "https://github.com/artberri/kode";
const AUTHOR_URL = "https://albertovarela.net/";
/** Footer links: bold ink without an underline, violet on hover. */
const FOOTER_LINK = "font-bold text-ink no-underline hover:text-violet";

/**
 * The four reasons, with each one's highlighter stroke as whole class names so Tailwind finds them.
 * The copy is message functions, called when the page renders.
 */
const REASONS = [
	{
		id: "basque",
		title: m.home_reason_basque_title,
		text: m.home_reason_basque_text,
		marker: "bg-[linear-gradient(transparent_55%,var(--color-mint)_55%)]",
	},
	{
		id: "free",
		title: m.home_reason_free_title,
		text: m.home_reason_free_text,
		marker: "bg-[linear-gradient(transparent_55%,var(--color-butter)_55%)]",
	},
	{
		id: "privacy",
		title: m.home_reason_privacy_title,
		text: m.home_reason_privacy_text,
		marker: "bg-[linear-gradient(transparent_55%,var(--color-lilac)_55%)]",
	},
	{
		id: "no-ads",
		title: m.home_reason_no_ads_title,
		text: m.home_reason_no_ads_text,
		marker: "bg-[linear-gradient(transparent_55%,var(--color-peach)_55%)]",
	},
] as const;

/** The manifesto's heading, labelling the section by `id`. */
function ReasonsIntro({ id }: { readonly id: string }) {
	return (
		<div className="flex min-w-0 flex-[1_1_340px] flex-col gap-space-4">
			<p className="m-0 font-display text-eyebrow text-violet uppercase">
				{m.home_reasons_eyebrow()}
			</p>
			<h2
				id={id}
				className="m-0 pb-space-3 font-display text-[length:clamp(32px,4vw,var(--text-display-lg))] leading-(--text-display-lg--line-height) font-extrabold tracking-(--text-display-lg--letter-spacing)"
			>
				{/* ".eus" as in the wordmark: smaller and violet. */}
				KODE<span className="text-[0.62em] text-violet">.eus</span>{" "}
				{m.home_reasons_title_lead()}{" "}
				<span className="whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-[4px] underline-offset-[10px]">
					{m.home_reasons_title_highlight()}
				</span>
			</h2>
			<p className="m-0 max-w-[340px] text-ink-muted">{m.home_reasons_subtitle()}</p>
		</div>
	);
}

/** The manifesto under the generator: the promises KODE keeps as it grows. */
function Reasons() {
	return (
		<section
			aria-labelledby="reasons"
			className={`${COLUMN} flex flex-wrap items-start gap-x-[72px] gap-y-space-7 pb-space-10`}
		>
			<ReasonsIntro id="reasons" />
			<ol
				// oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops the list role from a list-style: none list unless it is explicit
				role="list"
				className="m-0 min-w-0 flex-[999_1_520px] list-none border-b-firm border-ink p-0"
			>
				{REASONS.map(({ id, title, text, marker }, index) => (
					<li
						key={id}
						className="grid grid-cols-[48px_minmax(0,1fr)] gap-x-space-5 gap-y-space-2 border-t-firm border-ink py-space-7 sm:grid-cols-[72px_minmax(0,1fr)]"
					>
						{/* The list already numbers its items for screen readers. */}
						<span
							aria-hidden="true"
							className="font-display text-title font-extrabold text-violet"
						>
							{`0${String(index + 1)}`}
						</span>
						<div className="flex flex-col gap-space-3">
							<h3 className="m-0 font-display text-title">
								<span
									className={`-mx-space-1 box-decoration-clone px-space-1 ${marker}`}
								>
									{title()}
								</span>
							</h3>
							<p className="m-0 max-w-[560px] text-ink-muted">{text()}</p>
						</div>
					</li>
				))}
			</ol>
		</section>
	);
}

export default function Home() {
	return (
		<>
			<header className={`${COLUMN} py-[22px]`}>
				<Logo href="/" />
			</header>
			<main>
				<Hero />
				<section id="sortzailea" className={`${COLUMN} scroll-mt-space-6 pb-space-10`}>
					<QrGenerator />
				</section>
				<Reasons />
			</main>
			<footer className={COLUMN}>
				<div className="flex flex-wrap justify-between gap-space-3 border-t-soft border-line py-space-6 text-small text-ink-muted">
					<p className="m-0">
						<a href={SOURCE_URL} className={FOOTER_LINK}>
							{m.home_footer_free_software_link()}
						</a>{" "}
						{m.home_footer_free_software_rest()}
					</p>
					<p className="m-0">
						{/* The ergative -k stays outside the link, which names the person. */}
						<a href={AUTHOR_URL} className={FOOTER_LINK}>
							{m.home_footer_author_link()}
						</a>
						{m.home_footer_author_rest()}
					</p>
				</div>
			</footer>
		</>
	);
}
