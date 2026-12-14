import type { ComponentProps, ComponentType, createElement, ReactElement } from "react";

import type * as Entry from "../../../design-system/entry";

/** The components the design-system bundle exports, by name. */
export type Components = typeof Entry;
export type ComponentName = keyof Components;

/** What an entry builds its props with: one React's `createElement` and the components it renders. */
export interface Kit {
	readonly h: typeof createElement;
	readonly ui: Components;
}

/**
 * Props for every component the bundle exports, so the build test renders each one. The type
 * requires an entry per export: adding a component to `design-system/entry.ts` without one here
 * fails the type check. Children are built with the kit, so the bundle's copy renders the bundle's
 * components and the source's copy the source's.
 */
export type PropsTable = {
	readonly [Name in ComponentName]: (kit: Kit) => ComponentProps<Components[Name]>;
};

/** The named component with its props, built with the kit's React and components. */
export function elementOf(kit: Kit, name: ComponentName): ReactElement {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each entry's props are typed for its own component, which TypeScript can't follow through the name
	const component = kit.ui[name] as ComponentType<object>;
	return kit.h(component, COMPONENT_PROPS[name](kit));
}

/** Whether a name is one the props table covers. */
export function isComponentName(name: string): name is ComponentName {
	return Object.hasOwn(COMPONENT_PROPS, name);
}

function ignore(): void {
	// A handler the render never calls.
}

const radio = { name: "format", legend: "Format", onChange: ignore } as const;

/**
 * Exports that are parts of another component, by the component whose preview shows them: they
 * have no folder in `design-system/components/`, so the catalogue shows no card for them. Any
 * other export without a folder is a component missing its README and preview.
 */
export const PARTS: Readonly<Record<string, ComponentName>> = {
	TabPanel: "Tabs",
	OverflowMenuLink: "OverflowMenu",
	OverflowMenuButton: "OverflowMenu",
};

export const COMPONENT_PROPS: PropsTable = {
	Logo: () => ({ variant: "full" }),
	Icon: () => ({ name: "link", label: "Link" }),
	Button: () => ({ variant: "primary", icon: "download", children: "Download PNG" }),
	Tag: () => ({ variant: "butter", children: "New" }),
	Stamp: () => ({ tone: "mint", children: "Free" }),
	StepLabel: () => ({ step: 1, children: "Choose the content" }),
	UrlField: () => ({
		id: "url",
		label: "Address",
		value: "kode.eus",
		onChange: ignore,
		error: "Not an address",
	}),
	TextField: () => ({
		id: "name",
		label: "Name",
		value: "",
		onChange: ignore,
		optional: true,
		prefix: "@",
		hint: "As people know you",
	}),
	Tabs: () => ({
		items: [
			{ id: "link", label: "Link" },
			{ id: "text", label: "Text" },
		],
		value: "link",
		onChange: ignore,
		label: "Content type",
		idPrefix: "content",
	}),
	TabPanel: ({ h }) => ({
		id: "link",
		idPrefix: "content",
		selected: true,
		children: h("p", null, "Paste a link"),
	}),
	OptionTiles: ({ h, ui }) => ({
		...radio,
		items: [
			{ value: "png", label: "PNG", icon: h(ui.Icon, { name: "download" }) },
			{ value: "svg", label: "SVG", icon: h(ui.Icon, { name: "scan" }) },
		],
		value: "png",
	}),
	SegmentedControl: () => ({
		...radio,
		items: [
			{ value: "png", label: "PNG" },
			{ value: "svg", label: "SVG" },
		],
		value: "png",
		disabled: ["svg"],
		hint: "SVG needs a plain colour",
	}),
	SwatchPicker: () => ({
		...radio,
		items: [
			{ value: "violet", label: "Violet", color: "#6b3fa8" },
			{ value: "mint", label: "Mint", color: "#8ee6c9" },
		],
		value: "violet",
	}),
	ColorField: () => ({ id: "colour", label: "Colour", value: "#6b3fa8", onChange: ignore }),
	Notice: () => ({ tone: "success", children: "Saved" }),
	TicketCard: () => ({ label: "Your code", children: "Body", side: "Side" }),
	QrSticker: ({ h }) => ({
		children: h("svg", { viewBox: "0 0 1 1" }),
		label: "Scan me",
		tone: "butter",
	}),
	ChoiceChips: () => ({
		...radio,
		items: [{ value: "link", label: "Link", icon: "link" }],
		value: "link",
		more: { label: "More", items: [{ value: "text", label: "Text", icon: "text" }] },
	}),
	TextArea: () => ({
		id: "text",
		label: "Text",
		value: "Hello",
		onChange: ignore,
		maxLength: 300,
	}),
	PhoneField: () => ({
		id: "phone",
		label: "Phone",
		value: "600000000",
		onChange: ignore,
		countries: [
			{ code: "ES", name: "Spain", dial: "+34" },
			{ code: "FR", name: "France", dial: "+33" },
		],
		country: "ES",
		onCountryChange: ignore,
	}),
	PasswordField: () => ({ id: "password", label: "Password", value: "", onChange: ignore }),
	Switch: () => ({ id: "switch", label: "Paused", checked: true, onChange: ignore }),
	Checkbox: () => ({
		id: "terms",
		children: "I accept the terms",
		checked: false,
		onChange: ignore,
		required: true,
	}),
	DateTimeField: () => ({
		id: "when",
		label: "When",
		value: "2026-12-13T10:00",
		onChange: ignore,
		optional: true,
	}),
	Disclosure: () => ({ title: "More options", defaultOpen: true, children: "Hidden" }),
	DensityMeter: () => ({ modules: 33 }),
	DashboardNav: () => ({
		label: "Dashboard",
		moreLabel: "More",
		moreHeading: "Tools",
		items: [
			{ href: "/", label: "Home", icon: "home", current: false },
			{
				href: "/links",
				label: "Links",
				icon: "short-link",
				current: true,
				more: "Shorten long links",
			},
			{ href: "/settings", label: "Settings", icon: "settings", current: false },
		],
	}),
	PageSwitcher: () => ({
		pages: [
			{ name: "Mine", href: "/mine", current: true },
			{ name: "Shop", href: "/shop", current: false },
		],
		limit: 3,
		newPageHref: "/new",
	}),
	OpenPageLink: () => ({ name: "Mine", href: "https://kode.eus/mine" }),
	PasteField: () => ({
		id: "long-url",
		name: "url",
		label: "Long link",
		submitLabel: "Shorten",
		defaultValue: "kode.eus",
	}),
	CopyButton: () => ({ text: "https://kode.eus/k/abc", name: "the short link" }),
	SectionTabs: () => ({
		label: "Link",
		items: [
			{ href: "/link", label: "Link", icon: "link", current: true },
			{ href: "/link/qr", label: "QR", icon: "scan", current: false },
		],
	}),
	OverflowMenu: ({ h, ui }) => ({
		label: "Actions",
		children: [
			h(ui.OverflowMenuLink, {
				key: "open",
				href: "/open",
				icon: "external-link",
				children: "Open",
			}),
			h(ui.OverflowMenuButton, { key: "pause", icon: "pause", children: "Pause" }),
		],
	}),
	OverflowMenuLink: () => ({
		href: "/open",
		icon: "external-link",
		newTab: true,
		children: "Open",
	}),
	OverflowMenuButton: () => ({ icon: "pause", children: "Pause" }),
};
