# OptionTiles

A radio group drawn as rounded tiles with an icon: the selected tile turns `butter` with a firm ink border. Use it for visual choices: the frame, the dot shape, the corner shape.

- The consumer provides `name`, a `legend` (the group's accessible name, visually hidden), `items` (`value`, `label`, `icon`), `value` and `onChange`.
- `showLegend` turns the legend into a visible caption (14px, semibold, `ink-muted`) for a group with no other heading, such as the three groups of the "Forma" tab. Don't add a second heading next to a hidden legend.
- `size="md"` (100px, label under the icon) for frames and dot shapes; `size="sm"` (64px, icon only, label kept for screen readers and as a tooltip) for corner and centre shapes.
- They are real radio buttons: arrow keys move the selection, and the form value is the selected `value`.
- Icons are 36–40px, drawn in ink on the tile, with no colour of their own.
