# SegmentedControl

A radio group of ink-bordered pills; the selected one fills with `ink`. Use it for a short list of text choices, like the download format (PNG, SVG, WebP).

- The consumer provides `name`, a `legend` (visually hidden), `items` (`value`, `label`), `value` and `onChange`.
- Two to four options of one short word each. More, or choices that need a picture, go in `OptionTiles`.
- They are real radio buttons: arrow keys move the selection.
- `disabled` lists the values that can't be chosen right now (WebP where the browser can't encode it): they turn dashed and grey, and the arrow keys skip them. Always say why in `hint`, which describes the whole group.
- `centred` centres the options and the hint, for a control alone in a centred column like the download stub.
