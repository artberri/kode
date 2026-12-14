# ChoiceChips

A radio group drawn as pills, with an optional icon: the selected pill turns `butter` with a firm ink border. Use it to pick the QR type ("Zer partekatu nahi duzu?") and the social network.

- The consumer provides `name`, a `legend`, `items` (`value`, `label`, optional `icon` from `Icon`), `value` and `onChange`.
- The legend shows as a field label above the pills. Set `hideLegend` only when a heading right above already names the group.
- Use it for five or more short choices, or choices that read better with an icon. Two to four one-word choices with no icon go in `SegmentedControl`; choices that need a picture of the option go in `OptionTiles`.
- They are real radio buttons: arrow keys move the selection. The pills wrap onto as many lines as they need; never scroll them sideways.
- `more` (`label`, `items`) keeps the rarer choices behind a button after the pills: drawn as an unselected pill with a `chevron-down` after its label, as a `Disclosure` opens, so it reads as "show more choices" rather than as one of them or as adding something. Pressing it shows the rest after the first pills, so nothing moves, removes the button and moves focus to the first revealed pill. While one of the rest is the value, they all show and there is no button.
- The QR types show Esteka (`link`), Kontaktua (`contact`), WhatsApp (`chat`) and Sare sozialak (`share`) first, so they and "Gehiago" fit on one line in the generator, then Testua (`text`), Telefonoa (`phone`), SMSa (`sms`), E-maila (`mail`), Wifi (`wifi`), Ekitaldia (`calendar`) and Kokapena (`pin`).
