# DashboardNav

The dashboard's sections (Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak, Ezarpenak) as plain links in a `nav` named "Arbela".

- Below 1024px it is a tab bar, icon over label (11px), in a white pill with a firm ink edge; the page fixes it to the bottom of the screen. The buttons are as wide as their label, spread over the bar, so "Estatistikak" fits at 360px; a fade from the page colour sits behind the bar, so scrolled content doesn't show cut off. From 1024px it is a vertical list in the sidebar, icon beside label.
- The bar has room for five buttons. A section with `more` (a line saying what it holds: "Esteka luzeak laburtu") leaves the bar and goes in a list behind the fifth button, "Gehiago", with `dots`: a white card above the bar under a violet "Tresnak" heading, over a scrim. The sidebar lists every section in its place.
- "Gehiago" is a native `<details>`, so it opens without JavaScript; with it, Escape closes the list and returns focus to the button, and a press outside closes it. It looks selected while open, and while the page belongs to one of its sections.
- The current section has `aria-current="page"` and looks selected: a `butter` fill with an ink border. The others get a `line-strong` edge on hover.
- Plain links, so the Tab key reaches each in order; never a tab list.
- Each item names its section with one noun and an `Icon`: `home`, `pencil`, `short-link`, `chart`, `settings`.
