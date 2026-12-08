import type { MDXComponents } from "mdx/types";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

/** Links in a document: violet and underlined, as in body text elsewhere on the site. */
const LINK = "font-bold text-violet underline underline-offset-2 hover:text-ink";

/** The line under a document's title that dates the version in force. */
function LastUpdated({ children }: { readonly children: ReactNode }) {
	return <p className="m-0 mt-space-3 text-small text-ink-subtle">{children}</p>;
}

/**
 * A document's table of contents: its heading and list come from the MDX file. The heading names the
 * landmark, by the id rehype-slug gives "## Aurkibidea", so it isn't confused with the footer's.
 */
function Contents({ children }: { readonly children: ReactNode }) {
	return (
		<nav
			aria-labelledby="aurkibidea"
			className="mt-space-7 rounded-md border-soft border-line bg-surface-raised px-space-5 py-space-4 lg:sticky lg:top-space-6 lg:col-start-2 lg:row-[1/span_999] lg:mt-0 lg:max-h-[calc(100vh-2*var(--spacing-space-6))] lg:self-start lg:overflow-y-auto [&_h2]:mt-0 [&_ol]:mt-space-3"
		>
			{children}
		</nav>
	);
}

/**
 * How MDX documents (the terms, the privacy policy) map to the site's type styles. Next.js requires
 * this file for @next/mdx with the App Router.
 */
const components: MDXComponents = {
	h1: ({ children, ...props }: ComponentPropsWithoutRef<"h1">) => (
		<h1
			className="m-0 font-display text-[length:clamp(32px,4vw,var(--text-display-lg))] leading-(--text-display-lg--line-height) font-extrabold tracking-(--text-display-lg--letter-spacing)"
			{...props}
		>
			{children}
		</h1>
	),
	h2: ({ children, ...props }: ComponentPropsWithoutRef<"h2">) => (
		<h2 className="m-0 mt-space-9 scroll-mt-space-6 font-display text-title" {...props}>
			{children}
		</h2>
	),
	h3: ({ children, ...props }: ComponentPropsWithoutRef<"h3">) => (
		<h3 className="m-0 mt-space-6 scroll-mt-space-6 text-label" {...props}>
			{children}
		</h3>
	),
	p: (props: ComponentPropsWithoutRef<"p">) => <p className="m-0 mt-space-4" {...props} />,
	ul: (props: ComponentPropsWithoutRef<"ul">) => (
		<ul className="m-0 mt-space-4 list-disc pl-space-6 marker:text-violet" {...props} />
	),
	ol: (props: ComponentPropsWithoutRef<"ol">) => (
		<ol className="m-0 mt-space-4 list-decimal pl-space-6 marker:text-violet" {...props} />
	),
	li: (props: ComponentPropsWithoutRef<"li">) => <li className="mt-space-2" {...props} />,
	a: ({ children, ...props }: ComponentPropsWithoutRef<"a">) => (
		<a className={LINK} {...props}>
			{children}
		</a>
	),
	code: (props: ComponentPropsWithoutRef<"code">) => (
		<code className="font-mono text-code" {...props} />
	),
	table: (props: ComponentPropsWithoutRef<"table">) => (
		// The cookie names stay whole, so a narrow screen scrolls the table rather than breaking them.
		<div className="mt-space-4 overflow-x-auto [&_code]:whitespace-nowrap">
			<table className="w-full border-collapse text-small" {...props} />
		</div>
	),
	th: (props: ComponentPropsWithoutRef<"th">) => (
		<th
			className="border-b-firm border-ink px-space-3 py-space-2 text-left align-bottom"
			{...props}
		/>
	),
	td: (props: ComponentPropsWithoutRef<"td">) => (
		<td className="border-b-soft border-line px-space-3 py-space-3 align-top" {...props} />
	),
	LastUpdated,
	Contents,
};

export function useMDXComponents(): MDXComponents {
	return components;
}
