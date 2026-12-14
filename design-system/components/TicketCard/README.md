# TicketCard

The generator's container: a white card with a firm ink border and `radius-xl`, split by a dashed perforation into a main half and a `surface-peach` side half, like a ticket and its stub.

- The consumer provides the main content as `children` (the steps that set things up), the `side` content (the preview and the download action) and an accessible `label` ("QR sortzailea").
- From 980px the side sits to the right of a vertical tear line, 380px wide; below 980px it moves under the main half and the tear line turns horizontal. One breakpoint drives both, so the tear line always matches the layout.
- The preview on the side is the QR design exactly as it downloads, frame included: never wrap it in a `QrSticker`, which would add a second frame and label.
- One per page. It is the product, so nothing else on the page uses the perforation.
