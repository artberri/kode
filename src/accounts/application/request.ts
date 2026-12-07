/** What someone sent through the sign-up or sign-in form. */
export interface RequestInput {
	/** The address as it was typed. */
	readonly email: string;
	/** The token the form's bot challenge gave the browser, empty when it posted none. */
	readonly botToken: string;
	/** The IP the request came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}
