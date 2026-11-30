import { m } from "@/shared/i18n/paraglide/messages";
import { TextField } from "@/shared/ui/text-field";

import type { ContentFormProps } from "./content-form";
import { OptionalSections, useEventField } from "./event-sections";
import { AllDaySwitch, EventTimes } from "./event-times";
import { tooLongError } from "./too-long-error";

/**
 * Ekitaldia: a title and a start, which it needs, an optional end, whole days with "Egun osoa", an
 * optional place, and closed Azalpena and link sections. A code over the byte limit is told under
 * the title, which no closed section can hide.
 */
export function EventForm(props: ContentFormProps<"event">) {
	const { content, onChange, result } = props;
	const changeTitle = useEventField(content, onChange, "title");
	const changePlace = useEventField(content, onChange, "place");
	return (
		<>
			<TextField
				id="event-title"
				label="Izenburua"
				value={content.title}
				onChange={changeTitle}
				placeholder="Bertso saioa"
				error={tooLongError(result, m.form_event_too_long)}
			/>
			<EventTimes {...props} />
			<AllDaySwitch {...props} />
			<TextField
				id="event-place"
				label="Lekua"
				optional
				value={content.place}
				onChange={changePlace}
				placeholder="Kultur Etxea, Azpeitia"
				hint="Helbidea edo lekuaren izena, egutegian agertzeko."
			/>
			<OptionalSections {...props} />
		</>
	);
}
