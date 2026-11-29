<!-- Board: ./board.md -->

# Plan: Kontaktua and Ekitaldia

## Goal

Add the two structured types: Kontaktua (a vCard) and Ekitaldia (a calendar event). They bring Disclosure, for optional fields out of the way, and DateTimeField.

## Behaviour

- **B1.** Kontaktua needs a first name. Abizenak, Telefonoa, Posta and the Lana, Webgunea, Helbidea and Oharra sections are optional, and the optional sections start closed, except Lana. — _proved by:_ `src/qr-code/infrastructure/ui/qr-generator.contact.test.tsx`, "needs only a first name, and offers to save the contact" and "opens Lana and keeps Webgunea, Helbidea and Oharra closed"; `src/qr-code/application/design-qr-code.contact.acceptance.test.ts`, "waits for a first name".
- **B2.** Kontaktua encodes a vCard 3.0:
    - lines end in CRLF;
    - each value has `\`, `,`, `;` and line breaks escaped;
    - only filled fields get a line;
    - the lines are `N:<abizenak>;<izena>;;;`, `FN:<izena abizenak>`, `TEL;TYPE=CELL:+<international>`, `EMAIL`, `ORG`, `TITLE`, `URL`, `ADR;TYPE=WORK:;;<kalea>;<herria>;;<posta-kodea>;` and `NOTE`.

    — _proved by:_ `src/qr-code/domain/content/contact.test.ts`, "writes every filled field, in order", "escapes commas, semicolons and backslashes in every value" and the rest of `encodeContact`; `src/qr-code/domain/content/escape-text.test.ts`; `src/qr-code/application/design-qr-code.contact.acceptance.test.ts`, "encodes $name as a vCard".

- **B3.** Kontaktua's phone uses PhoneField and its rules (plan 2); its email uses Posta's address rule (plan 3); its website uses Esteka's link rule. — _proved by:_ `src/qr-code/application/design-qr-code.contact.acceptance.test.ts`, "refuses a card whose $field is wrong, as $reason, without encoding anything"; `src/qr-code/infrastructure/ui/qr-generator.contact.test.tsx`, "tells a wrong email once it is left" and "checks the phone with Telefonoa's rules".
- **B4.** Ekitaldia needs a title and a start. The end is optional, and an end before the start is refused. Moving the start past the end moves the end with it, keeping the same length. — _proved by:_ `src/qr-code/application/design-qr-code.event.acceptance.test.ts`, "refuses $field as $reason, without encoding anything" and "waits for $name"; `src/qr-code/domain/content/event.test.ts`, `moveStart`; `src/qr-code/infrastructure/ui/qr-generator.event.test.tsx`, "moves the end with a start that passes it, keeping the length" and "refuses an end set before the start".
- **B5.** Ekitaldia encodes `BEGIN:VEVENT`, `SUMMARY`, `DTSTART`, `DTEND` (when set), `LOCATION`, `DESCRIPTION` and `URL` (when filled), and `END:VEVENT`, each value trimmed:
    - nothing is escaped and a line break becomes a space, since Google Lens and the Mi scanner show `\,` and `\n` as typed (open question 1);
    - times are floating local times (`DTSTART:20261130T180000`, no `Z` and no `TZID`), which the scanning phone reads as its own clock time: the only form Google Lens and the Mi scanner both put at the right hour (open question 1);
    - with "Egun osoa" on, the fields ask for dates only and the code holds `DTSTART;VALUE=DATE:` and an exclusive `DTEND;VALUE=DATE:` the day after the last day. The Mi scanner shows it as plain text, a known limit (open question 1).

    — _proved by:_ `src/qr-code/domain/content/event.test.ts`, `encodeEvent`; `src/qr-code/application/design-qr-code.event.acceptance.test.ts`, "encodes $name"; `src/qr-code/infrastructure/ui/qr-generator.event.test.tsx`, "asks for dates only with Egun osoa, and brings the times back".

- **B6.** The time zone the times are in, the browser's, is named under the dates ("Orduak zure ordu-eremukoak dira (Europe/Madrid), eta egutegian ordu berean agertuko dira."). — _proved by:_ `src/qr-code/infrastructure/ui/qr-generator.event.test.tsx`, "names the browser's time zone under the dates".
- **B7.** Disclosure rows open and close with Enter and Space, announce whether they are open, and keep their fields' values when closed. A closed section's filled fields still go into the code. — _proved by:_ `src/shared/ui/disclosure.test.tsx` (Enter and Space are native to `<summary>`, which happy-dom doesn't toggle: the test proves a real summary that Tab reaches, and the keys are checked in a browser); `src/qr-code/infrastructure/ui/qr-generator.contact.test.tsx`, "adds the address once Helbidea is opened and filled, and keeps it closed".
- **B8.** Manual: the vCard saves the contact, accents included, and the event adds itself to the calendar at the right local time, from an iPhone camera and from Google Lens. — _proved by:_ manual.

## Context

### Sources

- [brief.md](brief.md).
- Page designs, `EdukiaKontaktua.dc.html` and `EdukiaGertaera.dc.html` (the Ekitaldia form): <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>.
- Design system, `Disclosure`, `DateTimeField`, `Switch`, and the `contact`, `calendar` and `plus` icons: <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>.
- RFC 2426, vCard 3.0: <https://www.rfc-editor.org/rfc/rfc2426>. RFC 5545, iCalendar: <https://www.rfc-editor.org/rfc/rfc5545>.

### Terms

The Basque words are proposals: the phase that writes an entry confirms its Basque word with the user first.

- **Contact** (new): a person's card, saved to the phone's contacts as a vCard. Code: `contact`. Basque: _Kontaktua_. Its web address is `website`, not `link`: that is the Esteka content type. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Event** (new): something on a date, added to the phone's calendar. Its times are in the browser's time zone, or whole days. Code: `event`. Basque: _Ekitaldia_, never _Gertaera_. Where it happens is `place` and its web address `url`, not `location` and `link`: those are the Kokapena and Esteka content types. Glossary: `docs/GLOSSARY.md`. Phase 2.

### Contracts

- **Domain:** `QrContent` gains `contact` (`firstName`, `lastName`, `phone`, `email`, `organisation`, `jobTitle`, `website`, `street`, `town`, `postcode`, `note`) and `event` (`title`, `start`, `end`, `allDay`, `place`, `description`, `url`), each with an encoder module and unit tests. The vCard escapes its values with `domain/content/escape-text.ts`, by RFC 2426; the event escapes nothing (B5).
- **Shared UI:** new `Disclosure` and `DateTimeField`; Icon gains `contact`, `calendar` and `plus`.
- **Each new type** also touches `EncodedContent` and `ContentProblem` in `domain/qr-content.ts`, `ENCODERS` in `domain/encode-content.ts`, `CONTENT_TYPES` and `EMPTY_DRAFTS` in `infrastructure/ui/content-types.tsx`, and `IconName` in `src/shared/ui/icon.tsx`. `DOWNLOAD_NAMES` already names every type.

### Dependencies

- Plan 1 blocks every phase.
- Plan 2 (PhoneField and the phone rules) blocks phase 1.
- Plan 3 (the TextField extensions, the address rule and Switch) blocks phases 1 and 2.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Source     | Affects   | Status                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------- | ---------------------------------------------------------------------------------- |
| 1   | Some scanners only take a bare `VEVENT`, others want it inside `BEGIN:VCALENDAR` with `VERSION:2.0`. Test both on an iPhone camera and Google Lens at the start of phase 2, and ship the one both read. Tested on 2026-11-29 with Google Lens and a Xiaomi phone's own scanner: Lens reads both shapes, the Mi scanner only the bare `VEVENT` (inside `VCALENDAR`, or with `TZID`, it shows plain text). Both read `…Z` UTC times as local clock time, an hour early in Madrid; only floating local times (`20261130T180000`) show the right hour on both. Lens never adds `LOCATION`, whatever its text. Tested again with both on the real build: both show `\,` and `\n` as typed, while a bare comma or semicolon reads right, and the Mi scanner shows an all-day `;VALUE=DATE` event as plain text. Its alternatives were worse: with bare dates (`DTSTART:20261212`) the Mi scanner puts the event at the time of the scan, and midnight to midnight gets the days right on both but isn't all day on Lens. All-day events keep `;VALUE=DATE`, and the Mi scanner's plain text is a known limit. | B5, B8     | Phase 2   | Resolved: a bare `VEVENT`, floating local times, no escapes; all day is text on Mi |
| 2   | A full contact with every section may reach Trinkoa. The density meter warns about it, but check that a realistic card stays at Ertaina or below. Checked in phase 1: the artboard's card (name, phone, email, Lana) is 188 bytes, 65 modules, Ertaina; every section filled is 309 bytes, 81 modules, Trinkoa, with a 200-character note 97.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Plan 1     | Phase 1   | Checked: realistic card is Ertaina; a full one is Trinkoa                          |
| 3   | The Mi scanner shows "ñ" wrong in every event variant, while Lens shows it right. It is likely every type: the code holds UTF-8 bytes with no ECI marker, and a scanner that assumes ISO-8859-1 misreads them. Plan 1 owns the encoding. On the real build, the app's own event codes show it right on the Mi scanner; only the hand-made test pages showed it wrong.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Plan 1, B8 | All types | Resolved: the app's codes read right on the Mi scanner                             |

## Phase 1: Add Disclosure and Kontaktua ✅

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaKontaktua.dc.html`)

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B1, B2, B3): the name alone, a full card and an invalid phone or email inside the card.
- [x] Component test `qr-generator` (B1, B7): Lana starts open and the rest start closed; opening Helbidea and typing adds the address to the code; closing it keeps the address.
- [x] Component test `disclosure.test.tsx` (B7).
- [x] Unit tests `content/contact` and `escape-text` (B2).

**To-do:**

- [x] Build `src/shared/ui/disclosure.tsx` to the design system. Add the `contact` and `plus` icons.
- [x] Add `domain/content/escape-text.ts`, `domain/content/contact.ts`, its `QrContent` member, `forms/contact-form.tsx` and its registry entry.
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`, asking the user to confirm each entry's Basque word before writing it. If the glossary doesn't exist yet, start it as plan 2, phase 1 describes, with plan 2's backfills.
- [x] Below the form, show "Zenbat eta datu gehiago, orduan eta QR trinkoagoa…".
- [x] If the code diverges from the design system's README or preview, update the artifact in the same change.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] B8 for Kontaktua.

## Phase 2: Add DateTimeField and Ekitaldia

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaGertaera.dc.html`)

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B4, B5): a timed event as floating local times, an all-day event over two days, and an end before the start.
- [x] Component test `qr-generator` (B4, B6): moving the start past the end moves the end; "Egun osoa" switches both fields to dates; the time zone line names the browser's zone.
- [x] Component test `date-time-field.test.tsx`: the `datetime-local` and `date` types, `min`, and messages.
- [x] Unit test `content/event` (B5): floating local times, the exclusive all-day end across a month's end, and escaping.

**To-do:**

- [x] Resolve open question 1 by scanning both shapes on real phones.
- [x] Build `src/shared/ui/date-time-field.tsx` to the design system. Add the `calendar` icon.
- [x] Add `domain/content/event.ts`, which writes the times as typed, with no time zone, so it stays pure. Add its `QrContent` member.
- [x] Add `forms/event-form.tsx`:
    - Izenburua;
    - Hasiera and Amaiera side by side;
    - the "Egun osoa" switch and its time zone hint;
    - Lekua (optional);
    - the closed Azalpena and "Esteka (sarrerak, izen-ematea)" sections.
- [x] Register Ekitaldia (label "Ekitaldia", never "Gertaera") with its scan sentence.
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`, asking the user to confirm each entry's Basque word before writing it.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [ ] B8 for Ekitaldia, including the iPhone camera. Google Lens dropping the place is a Lens limitation (open question 1), not a failure.

## Next step

Phase 2: Ekitaldia is in, and the design system's DateTimeField README now says floating times and gives the new time zone line; what remains is B8 on real phones. Run `/execute-plan .agents/plans/qr-content-types`.
