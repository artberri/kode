/** The page that completes a challenge from its emailed link, with a button that POSTs. */
export function confirmLink(appOrigin: string, token: string): string {
	const url = new URL("/hasi-saioa/egiaztatu", appOrigin);
	url.searchParams.set("token", token);
	return url.href;
}

/** The sign-up page. */
export function signUpLink(appOrigin: string): string {
	return new URL("/izena-eman", appOrigin).href;
}
