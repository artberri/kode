# PageSwitcher

The account's bio pages, at the top of the dashboard's sidebar from 1024px, and in the top bar below it. An account has up to 3.

- The button shows the current page's avatar (its first letter on `lilac`), its name and, from 1024px, `kode.eus/<name>`, with a `selector` icon. With no page yet it shows a dashed plus, "Zure orriak" and "0 / 3 orri". Its accessible name starts with "Aldatu orria".
- It opens the list: each page with its avatar, name and address, the current one with a `butter` fill, an ink border and `aria-current="true"`; then "Orri berria" with the count ("2 / 3 orri"). "Orri berria" is disabled at the limit, or while it has nowhere to go.
- From 1024px the list drops below the button; below it, it is a sheet from the bottom of the screen over a dimmed page, headed "Zure orriak", that also holds `children` (sign-out), since the sidebar's foot isn't there.
- The list follows the button in the page, so the Tab key goes on into it. Escape closes it and gives the focus back to the button; a click outside or a tap on the dimmed page closes it, on the click so the tap stops there.
