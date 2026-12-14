# CopyButton

An ink pill that copies a text, such as a short link's address: "Kopiatu" with the `copy` icon.

- After a copy it reads "Kopiatuta" with a `check` for two seconds; a visually hidden `<output>` announces it, and focus stays on the button.
- Several on one page each get a `name` that starts with the visible word and says what they copy: "Kopiatu kode.eus/k/abc234".
- It needs JavaScript, as the clipboard does. A copy the browser refuses leaves the button as it was.
