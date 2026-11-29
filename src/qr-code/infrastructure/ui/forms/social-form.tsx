import { useCallback, useState } from "react";

import { ChoiceChips } from "@/shared/ui/choice-chips";
import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import { splitMastodonAddress } from "../../../domain/content/social";
import { SOCIAL_NETWORKS, type SocialNetwork } from "../../../domain/qr-content";
import { SOCIAL_NETWORK_UI } from "../social-networks";
import type { ContentFormProps } from "./content-form";
import { problemOf } from "./problem-of";
import { tooLongError } from "./too-long-error";

const NETWORKS = SOCIAL_NETWORKS.map((network) => ({
	value: network,
	label: SOCIAL_NETWORK_UI[network].label,
	icon: SOCIAL_NETWORK_UI[network].icon,
}));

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
		? `Zure QRak profil hau irekiko du: ${result.encoded.payload}`
		: undefined;
}

/** The username, after the network's prefix chip; on Mastodon a whole address fills both fields. */
function UsernameField({ content, onChange, result }: ContentFormProps<"social">) {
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
			label="Erabiltzaile-izena"
			value={username}
			onChange={changeUsername}
			onBlur={leave}
			autoComplete="off"
			prefix={prefix}
			placeholder={example}
			hint="Profilaren esteka ere itsats dezakezu."
			success={successOf(result)}
			error={
				refused
					? `Erabiltzaile-izen hori ez da baliozkoa: idatzi hutsunerik eta ikur berezirik gabe. Adibidez: ${example}`
					: tooLongError(result, "Erabiltzaile-izen")
			}
		/>
	);
}

/** Mastodon's server, the host of the profile link. */
function ServerField({ content, onChange, result }: ContentFormProps<"social">) {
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
			label="Zerbitzaria"
			value={content.server}
			onChange={changeServer}
			onBlur={leave}
			autoComplete="off"
			inputMode="url"
			placeholder="mastodon.eus"
			hint="Zure kontua dagoen Mastodon zerbitzaria."
			error={
				left && problemOf(result, "server") !== undefined
					? "Zerbitzari hori ez da baliozkoa. Adibidez: mastodon.eus"
					: undefined
			}
		/>
	);
}

/**
 * Sare sozialak: the network, as chips with their logos, and the username, which becomes the
 * profile link. Mastodon also asks for its server.
 */
export function SocialForm(props: ContentFormProps<"social">) {
	const { content, onChange } = props;
	const changeNetwork = useCallback(
		(network: SocialNetwork) => {
			onChange({ ...content, network });
		},
		[content, onChange],
	);
	return (
		<>
			<ChoiceChips
				name="social-network"
				legend="Sare soziala"
				items={NETWORKS}
				value={content.network}
				onChange={changeNetwork}
				hint="Mastodon aukeratzean, zerbitzaria ere eskatuko dugu (adibidez, mastodon.eus)."
			/>
			<UsernameField {...props} />
			{content.network === "mastodon" && <ServerField {...props} />}
		</>
	);
}
