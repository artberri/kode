# DensityMeter

How dense the QR code is, as three segments and a sentence, so people know when to shorten their content or print bigger. It sits on the download side, under the preview.

- The consumer provides `modules`, the number of modules per side of the encoded code.
- Levels, at error correction Q: Arina up to 45 modules (version 7, `mint`, one segment), Ertaina up to 69 (version 13, `butter`, two), Trinkoa above (`peach`, three). Each level says what to do: "Ertaina: inprimatu gutxienez 3 cm-ko zabaleran."
- The level is in the words and the number of filled segments, not in the colour alone; the bar is hidden from assistive tech.
- It is not a live region: it changes with every keystroke. The download area's own announcements cover the result.
