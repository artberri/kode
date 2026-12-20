import { m } from "@/shared/i18n/paraglide/messages";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";

import { NEW_QR_CODE_PAGE, QR_CODES_PAGE } from "../web/paths";
import { QrCodeCard, type QrCodeEntry } from "./qr-code-card";
import type { QrAdapterProps } from "./qr-designer";

export interface QrCodesViewProps extends QrAdapterProps {
	/** A page of the account's QR codes, newest link first. */
	readonly codes: readonly QrCodeEntry[];
	/** How many codes the search matches, on every page. */
	readonly total: number;
	/** The address of the next page, keeping the search; `undefined` on the last. */
	readonly nextHref: string | undefined;
	/** As typed; empty for every code. */
	readonly search: string;
	/** The search box's name in the query. */
	readonly searchName?: string;
}

const EYEBROW = "m-0 font-display text-eyebrow text-violet uppercase";
const HIGHLIGHT =
	"whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-3 " +
	"underline-offset-[7px] [text-decoration-skip-ink:none]";

function CreateButton() {
	return (
		<Button href={NEW_QR_CODE_PAGE} icon="plus">
			{m.dashboard_qr_codes_create()}
		</Button>
	);
}

/** A page with no codes yet: what they are, and the way to make the first. */
function EmptyState() {
	return (
		<div className="flex flex-col items-center gap-space-5 pt-space-8 text-center lg:pt-14">
			<p className={EYEBROW}>{m.dashboard_qr_codes_eyebrow()}</p>
			<h1 className="m-0 font-display text-[length:clamp(28px,3.6vw,44px)] leading-[1.3] font-extrabold tracking-[-0.03em]">
				{m.dashboard_qr_codes_empty_title()}
			</h1>
			<p className="m-0 max-w-[620px] text-lead leading-(--text-lead--line-height) text-ink-muted">
				{m.dashboard_qr_codes_empty_text()}
			</p>
			<CreateButton />
		</div>
	);
}

/** The count and a search box: a plain GET form, so it works without JavaScript. */
function ListBar({
	total,
	search,
	searchName,
}: Pick<QrCodesViewProps, "total" | "search"> & { readonly searchName: string }) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-space-5">
			<h2 className="m-0 font-display text-[20px] font-bold">
				{m.dashboard_qr_codes_count({ count: total })}
			</h2>
			<form
				method="get"
				action={QR_CODES_PAGE}
				className="m-0 w-full sm:w-auto sm:flex-[0_1_420px]"
			>
				<label htmlFor="qr-search" className="sr-only">
					{m.dashboard_qr_codes_search_label()}
				</label>
				<div className="flex min-h-12 items-center gap-2.5 rounded-pill border-firm border-line-strong bg-surface-raised px-[18px] focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet">
					<Icon name="search" size={20} />
					<input
						id="qr-search"
						type="search"
						name={searchName}
						defaultValue={search}
						placeholder={m.dashboard_qr_codes_search_placeholder()}
						className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-subtle focus-visible:outline-none"
					/>
				</div>
			</form>
		</div>
	);
}

/**
 * /qr-kodeak: the account's dynamic QR codes, the links that have a saved design. With none, an
 * empty state; with some, a heading, "Sortu QR kodea", the count and search, the cards 50 at a
 * time and "Hurrengoa".
 */
export function QrCodesView({
	codes,
	total,
	nextHref,
	search,
	searchName = "q",
	...adapters
}: QrCodesViewProps) {
	if (total === 0 && search === "") {
		return <EmptyState />;
	}
	return (
		<div className="flex flex-col gap-space-8">
			<div className="flex flex-col gap-3.5">
				<p className={EYEBROW}>{m.dashboard_qr_codes_eyebrow()}</p>
				<h1 className="m-0 font-display text-[length:clamp(32px,3.6vw,44px)] leading-[1.3] font-extrabold tracking-[-0.03em]">
					{m.dashboard_qr_codes_title_lead()}{" "}
					<span className={HIGHLIGHT}>{m.dashboard_qr_codes_title_highlight()}</span>
				</h1>
				<p className="m-0 max-w-[640px] text-lead leading-(--text-lead--line-height) text-ink-muted">
					{m.dashboard_qr_codes_lead()}
				</p>
				<div>
					<CreateButton />
				</div>
			</div>
			<ListBar total={total} search={search} searchName={searchName} />
			{codes.length === 0 ? (
				<p className="m-0 text-body text-ink-muted">
					{m.dashboard_qr_codes_search_empty()}
				</p>
			) : (
				<div className="flex flex-col gap-3.5">
					{codes.map((entry) => (
						<QrCodeCard key={entry.code} {...entry} {...adapters} />
					))}
				</div>
			)}
			{nextHref !== undefined && (
				<a
					href={nextHref}
					className="self-center rounded-pill border-firm border-ink bg-surface-raised px-[22px] py-3 font-bold text-ink no-underline hover:-translate-y-px focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet"
				>
					{m.dashboard_links_next_page()}
				</a>
			)}
		</div>
	);
}
