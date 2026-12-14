# Tabs

Underline tabs that switch between panels of the same step: "Markoa", "Forma", "Koloreak".

- The consumer provides `items`, the selected `value`, `onChange`, an accessible `label` and an `idPrefix`, and renders every panel with `TabPanel` (`id`, the same `idPrefix`, `selected`), which ties it to its tab. All panels stay mounted and hidden while unselected, so each tab's `aria-controls` points at a real element.
- Keyboard: arrow keys move between tabs and select them, Home and End jump to the ends; only the selected tab is in the tab order.
- Two to four short nouns. For choosing a value (a format, a frame), use `SegmentedControl` or `OptionTiles`, not tabs. For tabs that are pages, each with its own address, use `SectionTabs`.
