"use client";

import { useFormStatus } from "react-dom";

import { m } from "@/shared/i18n/paraglide/messages";

import { Button, type ButtonProps } from "./button";

export type SubmitButtonProps = Omit<
	Extract<ButtonProps, { readonly href?: undefined }>,
	"type" | "pending" | "onClick" | "href"
> & {
	/**
	 * The action answered with another page, which is loading: the button stays pending until it
	 * shows, so the form doesn't look done, or post again. `useFullPageRedirect` says when.
	 */
	readonly leaving?: boolean;
};

/**
 * A form's submit button that shows the form sending: while its action runs, the button is
 * pending, so it can't post twice, and a status line tells screen readers. It stays pending while
 * the page it answered with loads (`leaving`). It must sit inside a
 * form whose `action` is a function; a form that posts to a URL leaves it to the browser.
 */
export function SubmitButton({ leaving = false, ...props }: SubmitButtonProps) {
	const status = useFormStatus();
	const pending = status.pending || leaving;
	return (
		<>
			<Button {...props} type="submit" pending={pending} />
			<output className="sr-only">{pending ? m.shared_submit_button_sending() : ""}</output>
		</>
	);
}
