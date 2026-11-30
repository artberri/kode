import { useCallback } from "react";

import { m } from "@/shared/i18n/paraglide/messages";
import { DateTimeField } from "@/shared/ui/date-time-field";
import { Switch } from "@/shared/ui/switch";

import { moveStart } from "../../../domain/content/event";
import { useTimeZone } from "../use-time-zone";
import type { ContentFormProps } from "./content-form";
import { problemOf } from "./problem-of";

/** A time for a date picked while the event is all day: the time it had, or midnight. */
const MIDNIGHT = "00:00";

/** What a field shows of a time: the date alone while the event is all day. */
function shown(value: string, allDay: boolean): string {
	return allDay ? value.slice(0, 10) : value;
}

/** A picked value back as `YYYY-MM-DDTHH:mm`: a picked date keeps the time it had. */
function picked(value: string, previous: string, allDay: boolean): string {
	if (!allDay || value === "") {
		return value;
	}
	return `${value}T${previous.slice(11, 16) || MIDNIGHT}`;
}

/** Hasiera and Amaiera side by side; a start that passes the end takes it along. */
export function EventTimes({ content, onChange, result }: ContentFormProps<"event">) {
	const { allDay } = content;
	const changeStart = useCallback(
		(value: string) => {
			onChange({ ...content, ...moveStart(content, picked(value, content.start, allDay)) });
		},
		[onChange, content, allDay],
	);
	const changeEnd = useCallback(
		(value: string) => {
			onChange({ ...content, end: picked(value, content.end, allDay) });
		},
		[onChange, content, allDay],
	);
	const start = shown(content.start, allDay);
	return (
		<div className="grid gap-space-5 min-[480px]:grid-cols-2">
			<DateTimeField
				id="event-start"
				label={m.form_event_start_label()}
				value={start}
				onChange={changeStart}
				allDay={allDay}
			/>
			<DateTimeField
				id="event-end"
				label={m.form_event_end_label()}
				optional
				value={shown(content.end, allDay)}
				onChange={changeEnd}
				allDay={allDay}
				min={start === "" ? undefined : start}
				error={
					problemOf(result, "end") === undefined
						? undefined
						: m.form_event_end_before_start()
				}
			/>
		</div>
	);
}

/** "Egun osoa", with the time zone the times are in. */
export function AllDaySwitch({ content, onChange }: ContentFormProps<"event">) {
	const timeZone = useTimeZone();
	const changeAllDay = useCallback(
		(allDay: boolean) => {
			onChange({ ...content, allDay });
		},
		[onChange, content],
	);
	return (
		<Switch
			id="event-all-day"
			label={m.form_event_all_day_label()}
			checked={content.allDay}
			onChange={changeAllDay}
			hint={timeZone === "" ? undefined : m.form_event_all_day_hint({ timeZone })}
		/>
	);
}
