import { pages, slugsOf } from "./pages";

// The names no username can take (docs/URLS.md), computed from the slug table and fixed lists,
// never kept by hand. The deploy-time check against existing usernames comes with the usernames.

const LANGUAGE_CODES = ["eu", "es", "en", "fr"];

const SYSTEM_WORDS = [
	"k",
	"q",
	"p",
	"s",
	"u",
	"api",
	"app",
	"admin",
	"www",
	"static",
	"assets",
	"img",
	"media",
	"_next",
	"auth",
	"login",
	"logout",
	"sartu",
	"irten",
	"kontua",
	"account",
	"settings",
	"ezarpenak",
	"dashboard",
	"panela",
	"arbela",
	"stats",
	"estatistikak",
	"pro",
	"help",
	// Top-level folders of public/ (reserved-words.integration.test.ts checks them).
	"fonts",
];

const KODE_WORDS = ["kode", "kodeeus"];

const RESERVED_FOR_LATER = ["blog", "berriak", "api-docs", "status", "egoera", "mcp"];

export const reservedWords: ReadonlySet<string> = new Set(
	[
		...pages.flatMap((page) => slugsOf(page)),
		...LANGUAGE_CODES,
		...SYSTEM_WORDS,
		...KODE_WORDS,
		...RESERVED_FOR_LATER,
	].filter((word) => word !== ""),
);

export function isReservedWord(name: string): boolean {
	return reservedWords.has(name.trim().toLowerCase());
}
