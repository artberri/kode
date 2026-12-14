# Notice

A bordered message block with an icon: `warning` (butter), `success` (mint) or `error` (white with a danger border and icon).

- Say what happened and what to do, in one or two plain Basque sentences, without apologising: "Kontraste txikia: baliteke mugikor batzuek QRa ez irakurtzea. Erabili kolore ilunagoa hondo argiaren gainean."
- Warnings and successes are announced politely (`role="status"`), errors at once (`role="alert"`).
- A live region added with its text already in it is often not announced. For a notice that comes and goes (the contrast warning), keep an empty `role="status"` element always on the page, render the notice inside it with `live={false}`, and don't hide the empty region with `display: none`.
- Field-level errors belong to the field (`UrlField`'s `error`), not a notice.
