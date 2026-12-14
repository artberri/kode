# PasswordField

A password field, hidden by default, with an "Erakutsi" / "Ezkutatu" toggle inside the box. Used for the WiFi password.

- The consumer provides `id`, `label`, `value` and `onChange`; the field owns the shown or hidden state.
- `onBlur` tells when the field is left: say a half-typed password is too short only then, not while it is typed.
- The toggle is a real button with `aria-pressed`, so screen readers hear whether the password is showing.
- `autoComplete` defaults to "off": people type a network's password to share it, so the browser shouldn't offer theirs.
- Say where the password goes, every time: "Pasahitza ez da zure gailutik ateratzen: QRa hemen bertan sortzen da."
