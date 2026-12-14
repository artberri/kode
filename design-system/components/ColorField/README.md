# ColorField

A labelled native colour picker showing the chosen hex value in `code`: QR colour, background, frame and frame text.

- The consumer provides `id`, a Basque `label` ("QRaren kolorea", "Hondoaren kolorea", "Markoaren kolorea", "Testuaren kolorea"), the `#RRGGBB` value and `onChange`, which receives the picked colour.
- Name the colour, not the part alone: "Markoa" or "Markoaren testua" would repeat the names of the frame tab and the frame text field.
- The label alone names the input; the hex value describes it.
- When a colour can't apply (the frame and text colours with no frame), set `disabled` rather than hiding the card, and say why in one line under the grid.
- The whole card is the click target; the browser's own picker opens.
- Lay several out in a grid of `minmax(220px, 1fr)` columns. When two chosen colours may make the QR hard to scan, show a warning `Notice` under the grid.
