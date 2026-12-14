# OverflowMenu

A round "…" button (`dots`) that opens a short list of actions on one thing, such as a link's card: a white card with a firm ink edge, under the button's right edge.

- Its `label` names what it acts on: "Aukera gehiago: Proba".
- Items are `OverflowMenuLink` (goes somewhere; `newTab` opens a new tab and says so to screen readers) and `OverflowMenuButton` (posts the form around it), each a verb with an icon: Ireki (`external-link`), Eten (`pause`), Aktibatu (`play`).
- A native `<details>`, so it opens and closes from the keyboard and without JavaScript; with it, Escape closes it and returns focus to the button, and a press outside closes it.
- Plain links and buttons, not ARIA menu items: the list has no arrow-key navigation, so it doesn't promise any.
