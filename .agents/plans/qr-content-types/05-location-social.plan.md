<!-- Board: ./board.md -->

# Plan: Kokapena, Sare sozialak and the page copy

## Goal

Add the last two types, Kokapena and Sare sozialak, with their Tabler brand icons. Then rewrite the page copy so it no longer talks only about links.

## Behaviour

- **B1.** Kokapena offers "Helbidea" (the default) or "Koordenatuak":
    - an address needs some text;
    - coordinates need a latitude from -90 to 90 and a longitude from -180 to 180, accepting a comma or a point as the decimal mark.

    — _proved by:_ `design-qr-code.location.acceptance.test.ts` ("refuses a $field out of range…", "waits for an address"); `content/location.test.ts` ("reads %j and %j as %s,%s", "refuses %j as a latitude", "refuses %j as a longitude"); `qr-generator.location.test.tsx` ("switches to Latitudea and Longitudea for coordinates, with a decimal comma", "waits until a coordinate is left to say it is out of range").

- **B2.** Kokapena encodes a map link:
    - Google Maps (the default) is `https://www.google.com/maps/search/?api=1&query=<address or lat,lng>`;
    - OpenStreetMap is `https://www.openstreetmap.org/search?query=<address>` for an address, or `https://www.openstreetmap.org/?mlat=<lat>&mlon=<lng>#map=17/<lat>/<lng>` for coordinates;
    - the query is percent-encoded.

    — _proved by:_ `design-qr-code.location.acceptance.test.ts` ("encodes a place as a map link: $payload"); `content/location.test.ts` ("searches an address in Google Maps, percent-encoded" and the other map formats).

- **B3.** "Probatu esteka nabigatzailean" opens the encoded link in a new tab, without giving it access to the page. — _proved by:_ `qr-generator.location.test.tsx` ("tries the encoded link in a new tab, without giving it the page").
- **B4.** Sare sozialak offers Instagram, TikTok, YouTube, X, Facebook, LinkedIn, Mastodon, Bluesky, Telegram and Twitch, each with its Tabler icon, with Instagram selected by default. — _proved by:_ `qr-generator.social.test.tsx` ("offers each network with its icon, Instagram first and checked"); `icon.test.tsx` ("draws at 2.4px, and a brand icon at 2px as Tabler does").
- **B5.** The username becomes the profile link:
    - `instagram.com/<u>`, `tiktok.com/@<u>`, `youtube.com/@<u>`, `x.com/<u>`, `facebook.com/<u>`, `linkedin.com/in/<u>`, `bsky.app/profile/<handle>`, `t.me/<u>`, `twitch.tv/<u>`, and for Mastodon `<server>/@<u>`, all over https;
    - a leading "@" is dropped;
    - a pasted profile URL of the selected network is reduced to its username;
    - the success line shows the full link.

    — _proved by:_ `design-qr-code.social.acceptance.test.ts` ("encodes a profile as its link: $payload", "reduces a pasted profile link to its username"); `content/social.test.ts` ("links %s's %s as %s", "drops a leading @ and the spaces around", "reduces a pasted %s link, %s, to %s"); `qr-generator.social.test.tsx` ("turns the username into the profile link, and says it in full", "moves the prefix chip and the link with the network").

- **B6.** Mastodon needs both a username and a server. "@izena@mastodon.eus", typed in the username field, fills both. — _proved by:_ `design-qr-code.social.acceptance.test.ts` ("reads a whole Mastodon address from the username field", "waits for a Mastodon server"); `content/social.test.ts` ("takes the server from a Mastodon address, over the server field", "splitMastodonAddress"); `qr-generator.social.test.tsx` ("asks Mastodon for its server, and splits a whole address into both fields", "refuses a wrong Mastodon server once it is left").
- **B7.** A username with spaces, or with characters the network doesn't allow in a profile path, is refused with an example. — _proved by:_ `design-qr-code.social.acceptance.test.ts` ("refuses a username with a space, without encoding anything"); `content/social.test.ts` ("refuses %s's %j", "refuses %j as a Mastodon server"); `qr-generator.social.test.tsx` ("waits until the username is left to refuse it, with an example").
- **B8.** The page's lead, its metadata description and the design system's "Real copy" no longer speak only of links, and the new wording is agreed with the user before it ships. — _proved by:_ `page.test.tsx` ("opens with the headline, the lead and a link to the generator", "describes the generator for every content type, not only links"); the design system README's "Real copy" carries the same lead.
- **B9.** Manual: each map link opens the right place in Google Maps or OpenStreetMap, and each network's link opens the profile (or the app), from an iPhone camera and from Google Lens. — _proved by:_ manual.

## Context

### Sources

- [brief.md](brief.md).
- Page designs, `EdukiaKokapena.dc.html` and `EdukiaSareak.dc.html`: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>.
- Design system: the `pin`, `share` and `brand-*` icons (the path data in `components/bundle.js`), ChoiceChips with icons, and the README's "Real copy": <https://claude.ai/artifact/F6S7WRQ3iMjcHHgbProwWe>.
- Tabler Icons 3.24.0, outline brand icons, MIT: <https://github.com/tabler/tabler-icons> (the licence is in the npm package `@tabler/icons@3.24.0`).
- Google Maps URLs: <https://developers.google.com/maps/documentation/urls/get-started>.

### Key files

| Area      | Files                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page copy | [page.tsx](../../../src/app/page.tsx) (`metadata.description`, the hero lead), [layout.tsx](../../../src/app/layout.tsx)                                  |
| Assets    | [ASSETS.md](../../../ASSETS.md), "Images and drawings"                                                                                                    |
| Security  | [docs/SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md): the CSP is unaffected, because the icons are inline and the map link is a plain navigation |

### Terms

The Basque words are proposals: the phase that writes an entry confirms its Basque word with the user first.

- **Location** (new): a place, given by its address or its coordinates, opened in Google Maps or OpenStreetMap. Code: `location`, with `mode` as `"address" | "coordinates"` and `map` as `"google-maps" | "openstreetmap"`. Basque: _Kokapena_; _Helbidea_, _Koordenatuak_. An event's place is `place`, not a location. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Social profile** (new): a person's profile on one social network, given by its username (and, on Mastodon, its server). Its networks are Instagram, TikTok, YouTube, X, Facebook, LinkedIn, Mastodon, Bluesky, Telegram and Twitch. Code: `social`, with `network`, `username` and `server`. Basque: _Sare sozialak_ for the type, _Sare soziala_ for one network. Glossary: `docs/GLOSSARY.md`. Phase 2.

### Contracts

- **Domain:** `QrContent` gains `location` (`mode`, `address`, `latitude`, `longitude`, `map`) and `social` (`network`, `username`, `server`), with the values in **Terms**, each with an encoder module and unit tests.
- **Each new type** also touches `EncodedContent` and `ContentProblem` in `domain/qr-content.ts`, `ENCODERS` in `domain/encode-content.ts`, `CONTENT_TYPES` and `EMPTY_DRAFTS` in `infrastructure/ui/content-types.tsx`, and `IconName` in `src/shared/ui/icon.tsx`. `DOWNLOAD_NAMES` already names every type.
- **Shared UI:** Icon gains `pin`, `share` and the ten `brand-*` icons. `brand-*` icons draw at 2px by default, as the design system's `Icon` does.
- **Assets:** one `ASSETS.md` row for the Tabler path data in `icon.tsx`, naming Tabler Icons 3.24.0, MIT, © Paweł Kuna.
- **Page metadata:** `metadata.description` in `page.tsx`.

### Dependencies

- Plan 1 blocks every phase.
- Plan 3 (the TextField `prefix` and `success`) blocks phase 2.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                  | Source | Affects | Status                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | Brand logos are trademarks. Using them to link to a person's own profile is the use the brands' guidelines allow, but keep them in ink, unaltered and next to the network's name. | Design | Phase 2 | Resolved: the Tabler paths are drawn unaltered in `currentColor`, ink, always inside a chip with the network's name |
| 2   | The final lead and description are the user's call. Propose two or three versions in phase 3 and wait for a pick.                                                                 | Brief  | Phase 3 | Resolved: the user wrote the lead and picked description B                                                          |

## Phase 1: Add Kokapena ✅

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaKokapena.dc.html`)

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B1, B2): an address in each map, coordinates in each map, and out-of-range coordinates.
- [x] Component test `qr-generator` (B1, B3): switching to Koordenatuak shows Latitudea and Longitudea; the test link has the encoded `href`, `target="_blank"` and `rel="noopener noreferrer"`.
- [x] Unit test `content/location` (B1, B2): decimal commas, percent-encoding and both map formats.

**To-do:**

- [x] Add `domain/content/location.ts` and its `QrContent` member.
- [x] Add `forms/location-form.tsx`:
    - a SegmentedControl "Nola adierazi lekua";
    - the address field, or Latitudea and Longitudea side by side;
    - a SegmentedControl "Zein mapatan ireki", with its hint;
    - the test link.
- [x] Register Kokapena with the `pin` icon and its scan sentence.
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`, asking the user to confirm each entry's Basque word before writing it. If the glossary doesn't exist yet, start it as plan 2, phase 1 describes, with plan 2's backfills.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] B9 for Kokapena.

## Phase 2: Add Sare sozialak with the Tabler icons ✅

> Design: <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA> (`EdukiaSareak.dc.html`)

**Outside-in TDD checklist:**

- [x] Acceptance test `design-qr-code` (B5, B6, B7): one username per network, a pasted profile URL, "@izena@mastodon.eus", and a username with a space.
- [x] Component test `qr-generator` (B4, B5, B6):
    - the network chips have their icons and Instagram is checked;
    - the field's prefix chip follows the network;
    - choosing Mastodon shows the server field.
- [x] Unit test `content/social` (B5, B6, B7).

**To-do:**

- [x] Add the `share` and ten `brand-*` icons to `icon.tsx` from the design system's `bundle.js`, with the 2px default for brand icons. Add the `ASSETS.md` row.
- [x] Add `domain/content/social.ts` and its `QrContent` member.
- [x] Add `forms/social-form.tsx`:
    - ChoiceChips "Sare soziala", with icons and the Mastodon hint;
    - the username field with the network's prefix chip and success line;
    - the Mastodon server field.
- [x] Register Sare sozialak with its scan sentence.
- [x] Write this phase's **Terms** to `docs/GLOSSARY.md`, asking the user to confirm each entry's Basque word before writing it.
- [x] If the code diverges from the design system's README or preview, update the artifact in the same change. (No divergence: the Icon README, `bundle.js` and `index.d.ts` already had `share` and the `brand-*` icons at 2px.)

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] B9 for Sare sozialak.

## Phase 3: Rewrite the page copy for every type ✅

**Description:** This phase runs once all eleven types work, so the copy describes what the page does.

**To-do:**

- [x] Propose two or three versions of the lead and the description to the user, and wait for a pick.
- [x] Update the hero lead and `metadata.description` in `page.tsx`, and the README's description of the generator if it only mentions links. (The README never mentioned links: no change.)
- [x] Update the design system README's "Real copy" with the new lead.

**Verify:**

- [x] `bun run qa` passes with zero warnings, including `page.test.tsx`.
- [x] B8: the page, its metadata and the design system say the same thing.

## Next step

Every phase is done: tick the plan on the board and archive it.
