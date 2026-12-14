# TextArea

A multi-line field with a rounded box, for messages and free text: the WhatsApp, SMS and email message, the text type, a contact's note.

- The consumer provides `id`, a visible `label`, the `value` and `onChange`; mark it `optional` when it is.
- Set `maxLength` whenever the text ends up in the QR code: the "n/max" counter sits at the end of the hint line. Use 160 for an SMS (one message), 300 for a WhatsApp message and 500 for free text.
- The hint says what happens with the text: "Mezua idatzita agertuko da; bidali aurretik alda daiteke."
- Pass `error` when the text can't go in the code, saying how to fix it: "Testu luzeegia QR baterako: kendu 12 karaktere." It replaces the hint, turns the border `danger` and is announced; the counter stays.
- It starts four rows tall and people can drag it taller; never shorter than three rows.
