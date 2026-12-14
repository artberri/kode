# Disclosure

A row that opens to show more fields: a plus in an ink circle and a title, between `line` hairlines. Use it to keep the optional parts of a long form out of the way ("Lana", "Helbidea", "Azalpena").

- The consumer provides a `title` and the fields as `children`; `defaultOpen` opens it on first render.
- It is a native `<details>`: Enter and Space open it and screen readers announce whether it is open. Open, the circle fills `ink` and the plus becomes a minus.
- Stack several in one container; the hairline closes the last one.
- Only optional fields go inside. Keep whatever the QR code needs to work outside, always visible.
- Every field inside makes the QR denser, so a form with disclosures shows a `DensityMeter` next to the preview.
