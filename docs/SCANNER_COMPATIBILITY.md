# Scanner compatibility

What real phone scanners do with each kind of code KODE makes, as tested on real phones. Unit tests prove a payload follows its format; only a real scanner proves a phone does the right thing with it, and scanners don't always follow the format. Read this before changing an encoder in `src/qr-code/domain/content/` or adding a content type, and add what a new real-phone check finds.

The scanners tested so far: the iPhone camera, Google Lens on Android, and the scanner built into a Xiaomi phone ("Mi scanner"). `src/qr-code/domain/scanner-compatibility.test.ts` keeps the traps below from coming back.

## Every type

- **Text is UTF-8 with no ECI marker.** The iPhone camera and Google Lens read accents right ("Goñi · Azpeitia — 19:00"), and so does the Mi scanner on codes the app makes.
- **Test with codes the app itself makes.** Hand-made test codes showed "ñ" wrong on the Mi scanner while the app's own codes showed it right, which sent an investigation the wrong way.

## By type

| Type                      | What works                                                                                                                                                                      | Known limits                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Esteka, Testua            | Opens the link, or shows the text, on the iPhone camera and Google Lens.                                                                                                        | —                                                                                                                                                                                       |
| Telefonoa, WhatsApp, SMSa | `tel:`, `https://wa.me/` and `SMSTO:` open the dialler, WhatsApp or the SMS app with the number and message, on the iPhone camera.                                              | Tapping a `tel:` number in Google Lens opens the dialler with `835` in front (`835+34616149830`). A code made with `qrencode` does the same, so it's a bug in Lens that KODE can't fix. |
| E-maila                   | Opens a mail app with the subject and message, on the iPhone camera and Google Lens.                                                                                            | —                                                                                                                                                                                       |
| Wifi                      | Joins the network on the iPhone camera and Google Lens, with `;` and accents in the name or password.                                                                           | —                                                                                                                                                                                       |
| Kontaktua                 | A vCard 3.0 with its values escaped as RFC 2426 asks saves the contact, accents included, on the iPhone camera and Google Lens.                                                 | —                                                                                                                                                                                       |
| Ekitaldia                 | A bare `VEVENT` with floating local times (`DTSTART:20261130T180000`) and unescaped text adds the event at the right hour on Google Lens, the Mi scanner and the iPhone camera. | See below.                                                                                                                                                                              |
| Kokapena                  | Google Maps and OpenStreetMap links open the right place on the iPhone camera and Google Lens.                                                                                  | —                                                                                                                                                                                       |
| Sare sozialak             | Profile links open the profile, or the network's app, on the iPhone camera and Google Lens.                                                                                     | —                                                                                                                                                                                       |

## A short link's code

- **The address is uppercase, `HTTPS://KODE.EUS/Q/<CODE>`,** so QR's alphanumeric mode holds it: a smaller, less dense code. Phone cameras open it as a link, and the redirect lowercases the path, so `/Q/ABC234` reaches `/q/abc234`. A lowercase letter or a query string would leave alphanumeric mode: `scanner-compatibility.test.ts` guards it. The real-phone check is done (plan `dynamic-qr/02`): iPhone and Android cameras open it as a link and land on the destination.

## Ekitaldia: what was tried

Tested on 2026-11-29 with Google Lens and the Mi scanner:

- **The shape.** Lens reads a bare `VEVENT` and one inside `BEGIN:VCALENDAR`; the Mi scanner reads only the bare `VEVENT`. Wrapped in `VCALENDAR`, or with a `TZID`, it shows plain text.
- **Times.** Both read UTC times (`…Z`) as local clock time, an hour early in Madrid. Only floating local times, with no `Z` and no `TZID`, show the right hour on both.
- **Text.** Both show iCalendar's escapes (`\,`, `\n`) as typed, while a bare comma or semicolon reads right. So the event escapes nothing, and a line break becomes a space.
- **Place.** Lens never adds `LOCATION`, whatever its text.
- **All-day events.** `DTSTART;VALUE=DATE:` with an exclusive `DTEND;VALUE=DATE:` works on Lens; the Mi scanner shows it as plain text. The alternatives were worse: with bare dates the Mi scanner puts the event at the time of the scan, and midnight to midnight isn't all day on Lens.

## Numbers in links

Write numbers as typed, never through `String(Number(…))`: a tiny coordinate becomes `5e-7`, which Google Maps reads as a word to search.

## Running a real-phone check

- Put every variant in one round: number them, scan each on every phone, and reply in one go (`Lens: 1 ok, 2 no event, …`). One idea per round turns the phone into the test loop.
- Make the variants with the app's own encoder (see "Every type").
