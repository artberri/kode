# Button

Pill buttons with a firm border and no shadow: `primary` (lilac), `secondary` (ink), `outline` (white) and `danger` (white, with a danger border and text), in `md` (46px) or `lg` (56px).

- **Primary** at most once per view, for the thing the view is for: "Deskargatu PNG" in the generator, "Hasi orain" in the hero.
- **Secondary** for a strong action that isn't the main one. **Outline** for the rest.
- **Danger** only for an action that can't be undone, such as deleting the account ("Ezabatu kontua…", "Kontua betiko ezabatu"), with the `trash` icon; on hover its background turns `danger-soft`. Say what is lost next to it.
- Labels are imperative verbs in Basque, sentence case: "Deskargatu PNG", not "DESKARGA" or "Deskarga botoia".
- Put a leading `icon` only when it adds meaning (`download` on the download button).
- `disabled` turns the button dashed and grey; say why next to it (for example the URL field's error), never leave a dead button unexplained.
- `pending` while what it started is still working, as while its form sends: it keeps its colours and label, a spinning ring takes the place of its icon (or comes before the label), and it ignores clicks but stays focusable. The app's form buttons turn it on by themselves while the form sends and tell screen readers "Bidaltzen…". Not the same as `disabled`, which says the action isn't available.
- With `href` it renders a link styled as a button; use that for navigation, a `<button>` for actions. Only buttons can be disabled.
