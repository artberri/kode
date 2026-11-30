import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { ChoiceChips } from "@/shared/ui/choice-chips";

import { SOCIAL_NETWORKS, type SocialNetwork } from "../../../domain/qr-content";
import { SOCIAL_NETWORK_UI } from "../social-networks";
import type { ContentFormProps } from "./content-form";
import { ServerField, UsernameField } from "./social-fields";

const NETWORKS = SOCIAL_NETWORKS.map((network) => ({
	value: network,
	label: SOCIAL_NETWORK_UI[network].label,
	icon: SOCIAL_NETWORK_UI[network].icon,
}));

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
				legend={m.form_social_network_legend()}
				items={NETWORKS}
				value={content.network}
				onChange={changeNetwork}
				hint={m.form_social_network_hint()}
			/>
			<UsernameField {...props} />
			{content.network === "mastodon" && <ServerField {...props} />}
		</>
	);
}
