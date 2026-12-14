# PhoneField

A phone number field with a country chip in front: the chip reads "ES +34" and opens the browser's own list of countries.

- The consumer provides `id`, `label`, `value` (the number without the prefix), `onChange`, `countries`, `country` and `onCountryChange`.
- Default the country from the browser, never from the network: the region of the first `navigator.languages` entry that names one, or most likely means one ("eu" → ES, "fr-FR" → FR), else ES. No time-zone table: a bare "en" starts on US, and people change the chip. The hint says so: "Herrialdea zure nabigatzailearen hizkuntzatik hartu dugu; alda dezakezu."
- Country names come from `Intl.DisplayNames("eu", { type: "region" })`, so they are in Basque without shipping a list; ship only the calling codes. Put the default country first, then the rest by Basque name.
- The list is a native `<select>` laid over the chip, named "Herrialdea eta aurrezenbakia": it is the most usable list on phones and with screen readers. No flags: flag emoji don't render on Windows.
- Accept the number with spaces, dashes or dots and strip them; if someone pastes it with a "+" prefix, take the country from it.
- Used by Telefonoa, WhatsApp, SMSa and Kontaktua.
