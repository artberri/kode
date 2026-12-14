# PasteField

A link field with its submit button inside one pill, for pasting a long link and sending it at once: the "Laburtu" bar of the Laburdurak page.

- The consumer provides `id`, `name`, a `label` ("Esteka luzea"), the button's verb `submitLabel` ("Laburtu") and the form around it; it posts with the form, so it works without JavaScript.
- The ink "https://" chip is visual only, as in `UrlField`: accept links with or without the scheme. A pasted or typed `https://` is dropped from the field, so it never shows twice; another scheme (`http://`) stays as typed and the chip hides.
- `size="lg"` for a page with nothing else yet (the empty list), `md` for a bar above a list. `labelHidden` keeps the label for screen readers only, where a heading already says what the field is for.
- From 640px the button sits inside the pill, on the right. Below it drops under the field, full width, and the field keeps its own pill.
- One violet focus ring goes around the whole pill while the text field has focus; the button draws its own when it has focus.
- `error` turns the border `danger`, marks the field invalid and is announced under it. `defaultValue` keeps what was typed after a post that came back with an error.
- `leaving` is for a post that answered with another page, still loading: the field keeps what was typed and the button stays pending until that page shows, so the form never looks emptied or done.
