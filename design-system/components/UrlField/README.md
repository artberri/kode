# UrlField

The pill-shaped link input with an ink "https://" chip in front: the first step of the generator.

- The consumer provides `id`, a visible `label` ("Nora eraman behar du zure QRak?"), the `value` and `onChange`, which receives the text as typed. `onBlur` tells it when the field is left.
- The chip always reads "https://" and is visual only, hidden from assistive tech. Accept what people paste either way: with or without `https://`.
- Validate as people type, but show `error` only once the value is clearly wrong, in plain Basque with an example: "Helbide hori ez da baliozkoa. Adibidez: kode.eus". Something that may still be half-typed, like a host without a dot ("kode"), waits for `onBlur`. The border turns `danger`, the field is marked invalid and the text is announced.
- `success` adds a check and confirms what will be encoded; `hint` is neutral help. Only one message shows, in the order error, success, hint.
