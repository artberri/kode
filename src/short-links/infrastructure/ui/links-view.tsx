import { m } from "@/shared/i18n/paraglide/messages";
import { Icon } from "@/shared/ui/icon";
import { Notice } from "@/shared/ui/notice";

import type { ShortLinkView } from "../../application/short-link-view";
import type { FormAction, PasteAnswer, StatusChangeAnswer } from "../web/link-list-handlers";
import { LINKS_PAGE, NEW_LINK_PAGE, NEXT_PAGE_PARAM, SEARCH_PARAM } from "../web/paths";
import type { LinkThumbnail } from "./link-thumbnail";
import { PasteLinkForm } from "./paste-link-form";
import { ShortLinkCard } from "./short-link-card";

export interface LinksViewProps {
	/** A page of the account's links, newest first. */
	readonly links: readonly ShortLinkView[];
	/** How many links the search matches, on every page. */
	readonly total: number;
	/** The cursor to the next page; `undefined` on the last. */
	readonly next: string | undefined;
	/** As typed; empty for every link. */
	readonly search: string;
	/** Whether a link was just deleted, which the page announces. */
	readonly deleted: boolean;
	readonly paste: FormAction<PasteAnswer>;
	readonly pause: FormAction<StatusChangeAnswer<"paused">>;
	readonly resume: FormAction<StatusChangeAnswer<"resumed">>;
	/** Draws each card's QR thumbnail. */
	readonly thumbnail: LinkThumbnail;
}

const EYEBROW = "m-0 font-display text-eyebrow text-violet uppercase";
const HIGHLIGHT =
	"whitespace-nowrap text-violet underline decoration-wave decoration-wavy decoration-3 " +
	"underline-offset-[7px] [text-decoration-skip-ink:none]";

/** The way to the full form, for a title, a chosen code or a campaign. */
function FullFormPrompt() {
	return (
		<p className="m-0 text-small text-ink-muted">
			{m.dashboard_links_full_form_prompt()}{" "}
			<a
				href={NEW_LINK_PAGE}
				className="font-bold text-ink underline underline-offset-4 hover:text-violet"
			>
				{m.dashboard_links_full_form_link()}
			</a>
		</p>
	);
}

/** Says a link was just deleted. */
function DeletedNotice() {
	return <Notice tone="success">{m.dashboard_links_deleted()}</Notice>;
}

/** A page with no links yet: a large paste field is all it has. */
function EmptyList({ paste, deleted }: Pick<LinksViewProps, "paste" | "deleted">) {
	return (
		<div className="flex flex-col items-center gap-space-7 pt-space-8 text-center lg:pt-14">
			{deleted && (
				<div className="w-full max-w-[820px] text-left">
					<DeletedNotice />
				</div>
			)}
			<p className={EYEBROW}>{m.dashboard_links_eyebrow()}</p>
			<h1 className="m-0 font-display text-[length:clamp(32px,4vw,52px)] leading-[1.25] font-extrabold tracking-[-0.03em]">
				{m.dashboard_links_empty_title_line_1()}{" "}
				<span className={HIGHLIGHT}>{m.dashboard_links_empty_title_line_2()}</span>
			</h1>
			<p className="m-0 max-w-[620px] text-lead leading-(--text-lead--line-height) text-ink-muted">
				{m.dashboard_links_empty_lead()}
			</p>
			<div className="w-full max-w-[820px] text-left">
				<PasteLinkForm action={paste} size="lg" labelHidden />
			</div>
			<FullFormPrompt />
		</div>
	);
}

/** The next page's address, keeping the search. */
function nextPageHref(search: string, next: string): string {
	const query = new URLSearchParams();
	if (search !== "") {
		query.set(SEARCH_PARAM, search);
	}
	query.set(NEXT_PAGE_PARAM, next);
	return `${LINKS_PAGE}?${query.toString()}`;
}

/** The count and a search box: a plain GET form, so it works without JavaScript. */
function ListBar({ total, search }: Pick<LinksViewProps, "total" | "search">) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-space-5">
			<h2 className="m-0 font-display text-[20px] font-bold">
				{m.dashboard_links_count({ count: total })}
			</h2>
			<form
				method="get"
				action={LINKS_PAGE}
				className="m-0 w-full sm:w-auto sm:flex-[0_1_420px]"
			>
				<label htmlFor="search" className="sr-only">
					{m.dashboard_links_search_label()}
				</label>
				<div className="flex min-h-12 items-center gap-2.5 rounded-pill border-firm border-line-strong bg-surface-raised px-[18px] focus-within:outline-focus focus-within:outline-offset-2 focus-within:outline-violet">
					<Icon name="search" size={20} />
					<input
						id="search"
						type="search"
						name={SEARCH_PARAM}
						defaultValue={search}
						placeholder={m.dashboard_links_search_placeholder()}
						className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-subtle focus-visible:outline-none"
					/>
				</div>
			</form>
		</div>
	);
}

/** The page's eyebrow, heading and lead, above a list that has links. */
function ListHeader() {
	return (
		<div className="flex flex-col gap-3.5">
			<p className={EYEBROW}>{m.dashboard_links_eyebrow()}</p>
			<h1 className="m-0 font-display text-[length:clamp(32px,3.6vw,44px)] leading-[1.3] font-extrabold tracking-[-0.03em]">
				{m.dashboard_links_title_lead()}{" "}
				<span className={HIGHLIGHT}>{m.dashboard_links_title_highlight()}</span>
			</h1>
			<p className="m-0 max-w-[640px] text-lead leading-(--text-lead--line-height) text-ink-muted">
				{m.dashboard_links_lead()}
			</p>
		</div>
	);
}

/** The page's cards, or a line saying the search found none. */
function LinkCards({
	links,
	pause,
	resume,
	thumbnail,
}: Pick<LinksViewProps, "links" | "pause" | "resume" | "thumbnail">) {
	if (links.length === 0) {
		return <p className="m-0 text-body text-ink-muted">{m.dashboard_links_search_empty()}</p>;
	}
	return (
		<div className="flex flex-col gap-3.5">
			{links.map((link) => (
				<ShortLinkCard
					key={link.code}
					link={link}
					pause={pause}
					resume={resume}
					thumbnail={thumbnail}
				/>
			))}
		</div>
	);
}

/**
 * /laburdurak: the account's short links. With none, a large paste field; with some, the paste bar,
 * the count and search, the cards 50 at a time, and "Hurrengoa" to the next 50.
 */
export function LinksView({
	links,
	total,
	next,
	search,
	deleted,
	paste,
	pause,
	resume,
	thumbnail,
}: LinksViewProps) {
	if (total === 0 && search === "") {
		return <EmptyList paste={paste} deleted={deleted} />;
	}
	return (
		<div className="flex flex-col gap-space-8">
			<ListHeader />
			{deleted && <DeletedNotice />}
			<div className="rounded-[28px] border-firm border-ink bg-surface-raised px-space-5 py-[22px] sm:px-6">
				<PasteLinkForm action={paste} />
				<div className="mt-3">
					<FullFormPrompt />
				</div>
			</div>
			<ListBar total={total} search={search} />
			<LinkCards links={links} pause={pause} resume={resume} thumbnail={thumbnail} />
			{next !== undefined && (
				<a
					href={nextPageHref(search, next)}
					className="self-center rounded-pill border-firm border-ink bg-surface-raised px-[22px] py-3 font-bold text-ink no-underline hover:-translate-y-px focus-visible:outline-focus focus-visible:outline-offset-2 focus-visible:outline-violet"
				>
					{m.dashboard_links_next_page()}
				</a>
			)}
		</div>
	);
}
