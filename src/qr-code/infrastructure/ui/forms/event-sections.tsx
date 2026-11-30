import { useCallback, useState } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { Disclosure } from "@/shared/ui/disclosure";
import { TextArea } from "@/shared/ui/text-area";
import { TextField } from "@/shared/ui/text-field";

import type { ContentOf } from "../../../domain/qr-content";
import type { ContentFormProps } from "./content-form";
import { LINK_ERRORS } from "./link-form";
import { problemOf } from "./problem-of";

type Event = ContentOf<"event">;

type TextKey = "title" | "place" | "description" | "url";

/** The most a description may hold, as the design shows. */
const MAX_DESCRIPTION_LENGTH = 300;

/** Changes one of the event's text fields, keeping the others. */
export function useEventField(content: Event, onChange: (content: Event) => void, key: TextKey) {
	return useCallback(
		(value: string) => {
			onChange({ ...content, [key]: value });
		},
		[onChange, content, key],
	);
}

/** The event's web address, by Esteka's rule. A half-typed host is only called wrong once left. */
function EventLink({ content, onChange, result }: ContentFormProps<"event">) {
	const changeUrl = useEventField(content, onChange, "url");
	const [left, setLeft] = useState(false);
	const leave = useCallback(() => {
		setLeft(true);
	}, []);
	const problem = problemOf(result, "url");
	const refused = problem !== undefined && (left || problem.reason !== "host");
	return (
		<TextField
			id="event-url"
			label={m.form_event_url_label()}
			optional
			inputMode="url"
			prefix="https://"
			value={content.url}
			onChange={changeUrl}
			onBlur={leave}
			placeholder={m.form_event_url_placeholder()}
			{...(refused
				? { error: LINK_ERRORS[problem.reason]() }
				: { hint: m.form_event_url_hint() })}
		/>
	);
}

/** The optional sections, both closed: their fields still count when closed. */
export function OptionalSections(props: ContentFormProps<"event">) {
	const { content, onChange } = props;
	const changeDescription = useEventField(content, onChange, "description");
	return (
		<div className="flex flex-col">
			<Disclosure title={m.form_event_description_section()}>
				<TextArea
					id="event-description"
					label={m.form_event_description_label()}
					optional
					value={content.description}
					onChange={changeDescription}
					maxLength={MAX_DESCRIPTION_LENGTH}
					hint={m.form_event_description_hint()}
				/>
			</Disclosure>
			<Disclosure title={m.form_event_url_section()}>
				<EventLink {...props} />
			</Disclosure>
		</div>
	);
}
