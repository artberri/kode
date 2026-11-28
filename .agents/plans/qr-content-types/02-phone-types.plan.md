<!-- Board: ./board.md -->

# Plan: Phone types

## Goal

Add Telefonoa, WhatsApp and SMSa. They share a phone field with a country chip whose default comes from the browser, so people abroad don't have to fix the prefix first.

## Behaviour

- **B1.** The country chip starts on the browser's country:
    - the region of the first `navigator.languages` entry that has one, explicit or likely (`eu` → ES, `fr-FR` → FR);
    - else ES.

    — _proved by:_ `default-country.test.ts`, "starts on $country for $languages", "skips a tag with no country we know, …" and "falls back to Spain"; `qr-generator.phone.test.tsx`, "starts the country chip on the browser's country, and says where it came from"

- **B2.** The country list shows every country with its Basque name and calling code ("Frantzia (+33)"), the default first, then the rest in Basque alphabetical order. Picking one changes the prefix the code uses. — _proved by:_ `qr-generator.phone.test.tsx`, "lists every country by its Basque name, the default first" and "calls the number in international format, and follows the chosen country"
- **B3.** The number is accepted with spaces, dashes, dots and brackets, which are stripped:
    - a pasted "+33 6 12…" or "0033 6 12…" sets the country from its prefix;
    - a national trunk "0" is dropped ("06 12…" in France encodes as +33 6 12…), except for Italy, Vatican City, San Marino and Ivory Coast, where the 0 is part of the number.

    — _proved by:_ `phone-number.test.ts`, "strips spaces, dashes, dots and brackets, …", "takes the country from $label", "drops a national trunk 0, …", "keeps $country's 0, …", "keeps the selected country when a pasted code is one it shares" and "splitInternational › moves a pasted prefix into the country, …"; `qr-generator.phone.test.tsx`, "takes the country from a pasted international number"

- **B4.** A number with fewer than 6 national digits, more than 15 digits counting the calling code, or letters, is refused with an error that gives an example. Half-typed numbers wait until the field is left, as links do. — _proved by:_ `phone-number.test.ts`, "refuses $number as $reason" and "accepts 6 national digits, and 15 counting the calling code"; `content/phone.test.ts`, "says why a number is refused"; `design-qr-code.acceptance.test.ts`, "refuses a phone number that is too short, …"; `qr-generator.phone.test.tsx`, "waits until the field is left to say a number is too short" and "refuses letters at once, with an example"
- **B5.** Telefonoa encodes `tel:+<code><number>`, and the scan sentence names the number in international format. — _proved by:_ `design-qr-code.acceptance.test.ts`, "encodes a phone number as a tel: link in international format"; `content/phone.test.ts`; `qr-generator.phone.test.tsx`, "calls the number in international format, and follows the chosen country"
- **B6.** WhatsApp encodes `https://wa.me/<code><number>`. When there is a message it adds `?text=` with the message percent-encoded (`%20` for spaces). The message is optional and stops at 300 characters. — _proved by:_ `content/whatsapp.test.ts`; `design-qr-code.acceptance.test.ts`, "encodes a WhatsApp chat as a wa.me link: $payload" and "refuses a WhatsApp message whose encoded link is over 1000 bytes"; `qr-generator.messaging.test.tsx`, "opens a chat with the number, and says so" and "writes an optional message in the chat, up to 300 characters"
- **B7.** SMSa encodes `SMSTO:+<code><number>:<message>`. The message is optional and stops at 160 characters, with the counter. — _proved by:_ `content/sms.test.ts`; `design-qr-code.acceptance.test.ts`, "encodes an SMS as SMSTO: $payload"; `qr-generator.messaging.test.tsx`, "prepares an SMS to the number, with an optional message of up to 160 characters"
- **B8.** Each of the three types keeps its own number, country and message when switching types (plan 1, B6). — _proved by:_ `qr-generator.messaging.test.tsx`, "keep their own number, country and message while switching between them"
- **B9.** Manual: the three codes open the dialler, WhatsApp and the SMS app with the number and message filled, on an iPhone camera and on Google Lens. — _proved by:_ manual, scanners can't run in tests.

## Context

### Sources

- [brief.md](brief.md).
- Page designs, `EdukiaTelefonoa.dc.html`, `EdukiaWhatsApp.dc.html` and `EdukiaSms.dc.html`: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>.
- Design system, `PhoneField` (its README describes the default country and the list) and the `phone`, `chat`, `sms` and `chevron-down` icons: <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>.
- ITU-T E.164 calling codes, the source for the calling-code table: <https://www.itu.int/pub/T-SP-E.164D>.

### Key files

| Area      | Files                                                                                                                                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan 1    | `src/qr-code/domain/qr-content.ts`, `src/qr-code/domain/content/`, `src/qr-code/infrastructure/ui/content-types.tsx`                           |
| Shared UI | [text-field.tsx](../../../src/shared/ui/text-field.tsx) and [url-field.tsx](../../../src/shared/ui/url-field.tsx) (field and message patterns) |

### Terms

This plan starts `docs/GLOSSARY.md`, so its first phase also backfills the domain terms plan 1 left in the code. The Basque words are proposals: the phase that writes an entry confirms its Basque word with the user first.

- **Content type** (backfill): the kind of content a code holds, which decides how it is encoded and what scanning it does. Its kinds are `QR_CONTENT_TYPES`. Code: `QrContentType` (`src/qr-code/domain/qr-content.ts`). Basque: each kind by its own name (_Esteka_, _Testua_ … _Ekitaldia_, never _Gertaera_); `DOWNLOAD_NAMES` gives the file names. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Content** (backfill): what people filled in for one type, as they typed it. Code: `QrContent`. Basque: _Edukia_. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Payload** (backfill): the text a code holds once its content is encoded, at most 1,000 UTF-8 bytes. Encoding ends empty, invalid with its problems, or valid. Code: `EncodedContent`, `ContentEncoding` and `encodeContent` (`src/qr-code/domain/encode-content.ts`). Basque: none on screen. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Density** (backfill): how many modules a side the code has, and the level that says how easily it scans. Code: `DensityMeter` (`src/shared/ui/density-meter.tsx`). Basque: _modulu_; the levels _Arina_, _Ertaina_, _Trinkoa_. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Phone number** (new): a number in international format: a country (ISO 3166-1 alpha-2), whose calling code prefixes it, and the national number. The country defaults to the browser's. Code: `domain/phone-number.ts`, `domain/countries.ts`, `defaultCountry`. Basque: _Telefono-zenbakia_; _Herrialdea_, _aurrezenbakia_. Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- **Domain:**
    - `domain/phone-number.ts` normalises, validates and formats numbers in international format, including the trunk-0 rule.
    - `domain/countries.ts` maps ISO 3166-1 alpha-2 codes to calling codes and holds no names.
    - `domain/default-country.ts` holds a pure `defaultCountry(languages)`.
    - `QrContent` gains `phone`, `whatsapp` and `sms`, each with `country`, `number` and, for WhatsApp and SMSa, `message`.
- **Browser adapter:** a small hook reads `navigator.languages` once. Country names come from `Intl.DisplayNames(["eu"], { type: "region" })`.
- **Shared UI:** new `PhoneField`; Icon gains `phone`, `chat`, `sms` and `chevron-down`.
- **Each new type** also touches `EncodedContent` and `ContentProblem` in `domain/qr-content.ts`, `ENCODERS` in `domain/encode-content.ts`, `CONTENT_TYPES` and `EMPTY_DRAFTS` in `infrastructure/ui/content-types.tsx`, and `IconName` in `src/shared/ui/icon.tsx`. `DOWNLOAD_NAMES` already names every type.

### Dependencies

- Plan 1 (content model, registry, TextArea, ChoiceChips) blocks every phase.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                        | Source        | Affects          | Status   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------- | -------- |
| 1   | `new Intl.Locale(tag).maximize()` almost always yields a region, so a time-zone table may be dead weight. Decide in phase 1 whether to ship a zone-to-country table, or only fall back to ES when `navigator.languages` is empty. Resolved: no table; B1 falls back to ES, so a bare `en` starts on US.                                 | Brief, B1     | Phase 1          | Resolved |
| 2   | A browser without Basque locale data returns English names or the bare code from `Intl.DisplayNames`. Accept that fallback rather than ship names, and sort with `Intl.Collator("eu")`. Resolved: accepted.                                                                                                                             | Design system | Phase 1          | Resolved |
| 3   | Trunk prefixes differ by country (Italy keeps its 0; a few countries use other trunk digits). The rule covers "0" except Italy. Countries with other trunk digits may need entries later. Deferred until someone reports one.                                                                                                           | B3            | Phase 1          | Deferred |
| 4   | Google Lens reads a `tel:` code right, but tapping the number opens the dialer with `835` in front (`835+34616149830`). A reference code made with `qrencode`, outside KODE, does the same, so the bug is Lens's and can't be fixed in KODE. The iPhone camera dials correctly. Expect the same when WhatsApp and SMSa go through Lens. | B9            | Phase 1, Phase 2 | Resolved |

## Phase 1: Add the phone field and Telefonoa ✅

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaTelefonoa.dc.html`)

**Description:** This builds PhoneField, the country default and the phone-number rules, and ships them with the simplest type that uses them.

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B5): `{ type: "phone", country: "ES", number: "600 112 233" }` encodes `tel:+34600112233`.
- [x] Component test `qr-generator` (B1, B2, B4, B5):
    - picking Telefonoa shows the chip on the default country;
    - choosing France re-encodes with +33;
    - a short number shows its error after leaving the field.
- [x] Component test `phone-field.test.tsx`: the label, the select named "Herrialdea eta aurrezenbakia", the chip text, messages and the invalid state.
- [x] Unit tests: `phone-number` (B3, B4: stripping, the +/00 prefix, the trunk 0 and the Italy exception, the 6–15 digit range), `default-country` (B1) and `content/phone`.

**To-do:**

- [x] Add `domain/countries.ts` from the E.164 list, and `domain/phone-number.ts`.
- [x] Add `domain/default-country.ts` and the browser hook in `infrastructure/ui/`.
- [x] Build `src/shared/ui/phone-field.tsx` to the design system. Add the `phone` and `chevron-down` icons.
- [x] Add `domain/content/phone.ts`, its `QrContent` member, `forms/phone-form.tsx` and its registry entry.
- [x] Start `docs/GLOSSARY.md` with this phase's **Terms**, the backfills included, in the shape `create-plan`'s glossary guide gives, asking the user to confirm each entry's Basque word before writing it. Add a line to `AGENTS.md` pointing at it. If another plan has started it already, add to it.
- [x] If the code diverges from the design system's README or preview, update the artifact in the same change.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] With the browser language set to French, the chip starts on FR (B1).
- [x] B9 for Telefonoa: the iPhone camera dials it; Google Lens adds `835` in front (open question 4).

## Phase 2: Add WhatsApp and SMSa

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaWhatsApp.dc.html`, `EdukiaSms.dc.html`)

**Description:** This adds the two messaging types on top of PhoneField and TextArea.

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B6, B7): both payloads, with and without a message, and a message with accents and "&".
- [x] Component test `qr-generator` (B8): numbers and messages typed in WhatsApp and in SMSa survive switching between them.
- [x] Unit tests `content/whatsapp` and `content/sms` (B6, B7): percent-encoding with `encodeURIComponent`, no `?text=` without a message, and the colon after the number in `SMSTO`.

**To-do:**

- [x] Add `domain/content/whatsapp.ts` and `domain/content/sms.ts` and their `QrContent` members.
- [x] Add `forms/whatsapp-form.tsx` (300 characters, hint "Mezua idatzita agertuko da; bidali aurretik alda daiteke.") and `forms/sms-form.tsx` (160 characters, hint "160 karaktere arte mezu bakarrean doa.").
- [x] Register both, with the `chat` and `sms` icons and their scan sentences.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [ ] B9 for WhatsApp and SMSa.

## Next step

Phase 2: check B9 by hand for WhatsApp and SMSa (the iPhone camera and Google Lens), then mark the phase done. Run `/execute-plan .agents/plans/qr-content-types`.
