# DateTimeField

A date and time field in the same pill as the other fields, using the browser's own picker. Used for an event's start and end.

- The consumer provides `id`, `label`, `value` and `onChange`. The value is local time, `YYYY-MM-DDTHH:mm`, or `YYYY-MM-DD` with `allDay`.
- Pair it with a `Switch` "Egun osoa" that sets `allDay` on both the start and the end.
- Encode the times as floating local times (`DTSTART:20261212T190000`, no `Z` and no `TZID`): Google Lens and phones' own scanners read `…Z` as local clock time, an hour off in Madrid, and some show a `TZID` event as plain text. Say which time zone they were typed in, under the "Egun osoa" switch: "Orduak zure ordu-eremukoak dira (Europe/Madrid), eta egutegian ordu berean agertuko dira."
- Set the end's `min` to the start, and when the start moves past the end, move the end with it rather than showing an error.
