# QrSticker

The QR code presented as a sticker: a white card with an ink border and `radius-lg`, and a dashed tear-off stub carrying a short call to action in `sticker`.

- The consumer provides the QR code as `children`, an image named by its link (an `<img>` with `alt`, or an `<svg>` with `role="img"` and an `aria-label`), and the stub `label` ("Eskaneatu").
- It has no width of its own: the container, or `className`, sets it (300px in the hero).
- `tone` colours the stub: `butter` (default), `mint` or `lilac`.
- `tilt` rotates it 4° for the hero illustration, its main use. The generator's live preview doesn't use `QrSticker`: it shows the QR design exactly as it downloads, which draws its own frame and label.
- QR modules are always `ink` (or the person's chosen colour) on white; the finder corners may use `violet`. Never put the code on a tinted fill.
