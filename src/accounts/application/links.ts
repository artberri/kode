// The dashboard's pages an email links to, as paths: the sender puts them on the dashboard's origin
// it is configured with, so no request can choose the host a link points at.

/** The page that completes a challenge from its emailed link, with a button that POSTs. */
export function confirmLink(token: string): string {
	return `/hasi-saioa/egiaztatu?${new URLSearchParams({ token }).toString()}`;
}

/** The sign-up page. */
export function signUpLink(): string {
	return "/izena-eman";
}
