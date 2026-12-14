import type { Metadata } from "next";
import localFont from "next/font/local";

import { m } from "@/shared/i18n/paraglide/messages";

import "./globals.css";

// Self-hosted OFL fonts only, never the Google Fonts CDN: see ASSETS.md. Both are the Latin
// subset of a variable font, so one file each covers the weights the design uses
// (Unbounded 600–800, DM Sans 400–700). `weight` declares the file's full range, so the
// browser never synthesizes bold.
const unbounded = localFont({
	src: "./fonts/unbounded-latin-wght-normal.woff2",
	weight: "200 900",
	variable: "--font-unbounded",
});
const dmSans = localFont({
	src: "./fonts/dm-sans-latin-wght-normal.woff2",
	weight: "100 1000",
	variable: "--font-dm-sans",
});

export function generateMetadata(): Metadata {
	return {
		metadataBase: new URL("https://kode.eus"),
		title: {
			default: "KODE",
			template: "%s · KODE",
		},
		description: m.layout_description(),
		// The six files from evilmartians.com/chronicles/how-to-favicon-in-2021-six-files-that-fit-most-needs,
		// served from public/ rather than as app/ metadata routes: for those, `next dev` writes a type
		// validator with unused imports, which fails the type check. The ICO's `sizes` keeps Chrome from
		// picking it over the SVG.
		icons: {
			icon: [
				{ url: "/favicon.ico", sizes: "32x32" },
				{ url: "/icon.svg", type: "image/svg+xml" },
			],
			apple: "/apple-touch-icon.png",
		},
		manifest: "/manifest.webmanifest",
	};
}

export default function RootLayout({ children }: LayoutProps<"/">) {
	// data-scroll-behavior: Next.js turns smooth scrolling off while it navigates between pages, so
	// only in-page anchors, such as a document's table of contents, scroll smoothly; never for someone
	// who asks for less motion. suppressHydrationWarning: browser extensions (LanguageTool's
	// data-lt-installed, for one) add attributes to <html> before React loads; it covers this
	// element's attributes only, never its children.
	return (
		<html
			lang="eu"
			data-scroll-behavior="smooth"
			suppressHydrationWarning
			className={`${unbounded.variable} ${dmSans.variable} motion-safe:scroll-smooth`}
		>
			<body>{children}</body>
		</html>
	);
}
