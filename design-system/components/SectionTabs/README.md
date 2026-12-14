# SectionTabs

Underline tabs that are links to the pages of one thing: a link's Laburdura, QR kodea and Estatistikak. The current page's tab is `ink` with the 4px `violet` underline; the others are `ink-subtle`, over a `line` hairline.

- The consumer provides an accessible `label` (what the pages are the parts of) and `items`, each with `href`, `label`, an optional `icon` and `current`.
- It is a `<nav>` of plain links, so it works without JavaScript; the current one has `aria-current="page"`.
- Use it when each tab is its own page, with its own address. To switch panels on one page, use `Tabs`.
- List only tabs whose page exists: a tab that leads nowhere waits until its page does.
