# TextField

A single-line pill input with a visible label: the frame text, and the plain fields of each QR type (network name, email address, subject, a contact's name).

- The consumer provides `id`, a visible `label`, the `value` and `onChange`, which receives the text.
- Give it a `name` when it sits in a form that posts to the server (the sign-in forms), so the form works before the page's JavaScript loads.
- Mark optional fields with `optional`, which adds " (aukerakoa)" to the label; never mark the required ones.
- Set `type` and `autoComplete` for what it holds (`email`, `given-name`, `organization`…), so phones show the right keyboard and can fill it.
- `prefix` puts an ink chip before the input ("instagram.com/", "https://"). It is visual only, so `hint` or `success` repeats the whole value: "Zure QRak profil hau irekiko du: https://instagram.com/kode.eus".
- Set `maxLength` when the text has to fit somewhere (16 for the frame label); the counter shows how much is left and the input stops there.
- Placeholders show an example ("Eskaneatu"), never the label.
- When the text can't apply (no frame), set `disabled` rather than hiding the field, so the page doesn't jump, and say why in the `hint`: "Markorik gabe, ez dago testurik." Keep a hint while it is enabled too ("Gehienez 16 karaktere."), so the line under it stays.
- Only one message shows, in the order `error`, `success`, `hint`.
