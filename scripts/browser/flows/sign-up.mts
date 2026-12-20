import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import type { Flow } from "../shoot.mts";

// Signs up a new address from the form to the dashboard, shooting each step. The code comes from
// the email the local server wrote to disk, as every local sign-in email is.

const EMAILS = ".wrangler/tmp/email";

/** The text of the newest email the local server wrote. */
function latestEmail(): string {
	const [newest] = readdirSync(EMAILS, { recursive: true, encoding: "utf8" })
		.filter((path) => path.includes("email-text") && path.endsWith(".txt"))
		.map((path) => join(EMAILS, path))
		.toSorted((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
	if (newest === undefined) {
		throw new Error(`No email in ${EMAILS}`);
	}
	return readFileSync(newest, "utf8");
}

export default async function signUp({ page, go, shot }: Flow): Promise<void> {
	await go("/sortu-kontua", "app");
	await shot("sign-up form");
	await page.getByLabel("Helbide elektronikoa").fill(`flow${String(Date.now())}@kode.eus`);
	// The terms checkbox is drawn by its first label; the second holds links, so a click there opens one.
	await page.locator('label[for="terms"][aria-hidden="true"]').click();
	await page.getByRole("button", { name: "Sortu kontua" }).click();
	await page.waitForURL("**/hasi-saioa/kodea");
	await shot("code page");
	const [code] = /\b\d{3} ?\d{3}\b/u.exec(latestEmail()) ?? [];
	if (code === undefined) {
		throw new Error("The newest email holds no code");
	}
	await page.getByLabel("Egiaztapen-kodea").fill(code);
	await page.getByRole("button", { name: "Hasi saioa" }).click();
	await page.waitForURL((url) => url.pathname === "/");
	await shot("dashboard, signed in");
}
