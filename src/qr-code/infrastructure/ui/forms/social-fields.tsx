import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import { splitMastodonAddress } from "../../../domain/content/social";
import { SOCIAL_NETWORK_UI } from "../social-networks";
import type { ContentFormProps } from "./content-form";
import { problemOf } from "./problem-of";
import { tooLongError } from "./too-long-error";

/** Whether the field has been left once: a half-typed value is only called wrong after that. */
function useLeft(onLeave?: () => void) {
	const [left, setLeft] = useState(false);
	const leave = useCallback(() => {
		setLeft(true);
		onLeave?.();
	}, [onLeave]);
	return [left, leave] as const;
}

function successOf(result: DesignQrCodeResult): string | undefined {
	return result.status === "ready" && result.encoded.type === "social"
		? m.form_social_success({ link: result.encoded.payload })
		: undefined;
}

/** The username, after the network's prefix chip; on Mastodon a whole address fills both fields. */
export function UsernameField({ content, onChange, result }: ContentFormProps<"social">) {
	const { network, username } = content;
	const splitAddress = useCallback(() => {
		const split = network === "mastodon" ? splitMastodonAddress(username) : undefined;
		if (split !== undefined) {
			onChange({ ...content, ...split });
		}
	}, [content, network, username, onChange]);
	const [left, leave] = useLeft(splitAddress);
	const changeUsername = useCallback(
		(value: string) => {
			onChange({ ...content, username: value });
		},
		[content, onChange],
	);
	const { prefix, example } = SOCIAL_NETWORK_UI[network];
	const refused = left && problemOf(result, "username") !== undefined;
	return (
		<TextField
			id="social-username"
			label={m.form_social_username_label()}
			value={username}
			onChange={changeUsername}
			onBlur={leave}
			autoComplete="off"
			prefix={prefix}
			placeholder={example}
			hint={m.form_social_username_hint()}
			success={successOf(result)}
			error={
				refused
					? m.form_social_username_invalid({ example })
					: tooLongError(result, m.form_social_username_too_long)
			}
		/>
	);
}

/** Mastodon's server, the host of the profile link. */
export function ServerField({ content, onChange, result }: ContentFormProps<"social">) {
	const [left, leave] = useLeft();
	const changeServer = useCallback(
		(value: string) => {
			onChange({ ...content, server: value });
		},
		[content, onChange],
	);
	return (
		<TextField
			id="social-server"
			label={m.form_social_server_label()}
			value={content.server}
			onChange={changeServer}
			onBlur={leave}
			autoComplete="off"
			inputMode="url"
			placeholder="mastodon.eus"
			hint={m.form_social_server_hint()}
			error={
				left && problemOf(result, "server") !== undefined
					? m.form_social_server_invalid()
					: undefined
			}
		/>
	);
}
