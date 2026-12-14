# SwatchPicker

A radio group of round colour swatches; the selected one gets a white gap and an ink ring. Use it for quick palette presets.

- The consumer provides `name`, a `legend` (visually hidden), `items` (`value`, a Basque colour `label` such as "Morea" or "Menda", and the `color` itself), `value` and `onChange`.
- The label is read out by screen readers; the selection is shown by the ring, never by colour alone.
- `value` may be `undefined`: no swatch is chosen, as when someone edits a colour by hand and it matches no preset.
- `showLegend` shows the legend as a caption above the swatches ("Paleta" in the generator).
- Put a `ColorField` next to it when people may want any colour, not only the presets.
