KODE makes bio pages, short links with click stats and free QR codes, all in Basque. The QR generator stays free and works in the browser with no account. The look is a sticker sheet: pale lilac paper, firm ink outlines, dashed tear lines, rubber stamps and soft pastel fills. Playful, never childish; bold outlines, never drop shadows.

## Content fundamentals

- **Basque only.** All user-facing text is in Basque (euskara batua), including labels, errors, `alt` and `aria-label` text and metadata. The document declares `lang="eu"`.
- **Speak to one person, informally** (`zu`): "Itsatsi esteka", "Deskargatu zure QRa". Short sentences, active voice.
- **Name things the way people do:** "esteka" (link), "markoa" (frame), "forma" (shape), "koloreak" (colours), "deskargatu" (download). Not "URL kodeketa" or "SVG esportazioa".
- **Buttons are verbs** in sentence case, with the object when it helps: "Deskargatu PNG", "Hasi orain".
- **Errors say what is wrong and how to fix it**, with an example, and never apologise: "Helbide hori ez da baliozkoa. Adibidez: kode.eus".
- **Help sits under the field, always visible**, never behind an ⓘ tooltip. Mark optional fields with " (aukerakoa)", never the required ones.
- **Say what the code will do when scanned**, in the person's terms: "Eskaneatzean: Kafetegia_WiFi sarera konektatzea proposatuko du, pasahitza idatzi gabe."
- **The QR types** are named Esteka, Testua, Telefonoa, WhatsApp, SMSa, E-maila, Wifi, Kontaktua, Ekitaldia, Kokapena and Sare sozialak, in that order; the type picker shows Esteka, Kontaktua, WhatsApp and Sare sozialak first and keeps the rest behind "Gehiago". An event is an "ekitaldia", never a "gertaera".
- **Casing:** the brand is "KODE" in text; the wordmark is "KODE.eus", with a smaller `violet` ".eus". Headlines end with a full stop: "QR kodeak. Euskaraz. Doan."
- **No emoji.** Use `Icon`.
- Real copy to reuse:
    - Headline: "QR kodeak. Euskaraz. Doan."
    - Lead: "Aukeratu zer partekatu, emaiozu nahi duzun itxura eta deskargatu. Konturik gabe, eta dena zure nabigatzailean."
    - Tag: "Doan · konturik gabe · euskaraz"
    - Privacy line: "Zure gailuan sortua. Ez dugu ezer gordetzen."
    - Type question: "Zer partekatu nahi duzu?"
    - Manifesto: "MANIFESTUA", "KODE.eus aukeratzeko lau arrazoi." (with \".eus\" as in the wordmark), "KODE hazten denean ere, hauek ez dira aldatuko.", then Lehenengo euskaraz, Muxutruk betirako, Pribatutasuna lehenestea and Iragarkirik gabe, each with its sentence.
    - Footer: "Software librea maitatu, faxismoa gorrotatu" (linking "Software librea" to the source code) and "Alberto Varelak desorduetan egina" (linking the name, with the ergative "-k" outside the link).

## Visual foundations

### Colour

- Page ground is `surface`; cards and panels are `surface-raised`; the download side of the generator is `surface-peach`.
- All text is `ink`, `ink-muted` for supporting copy, `ink-subtle` for inactive tabs and counters. On an `ink` fill, text is `on-ink`.
- `violet` is the one accent for text and lines: step labels, the highlighted headline word, the wordmark's ".eus", the active tab, the focus ring, the QR finder corners.
- The pastels (`lilac`, `butter`, `mint`, `peach`) are fills, always with `ink` text and an `ink` outline: `lilac` for the primary button, `butter` for the selected option and warnings, `mint` for stamps, success and a switch that is on. The `DensityMeter` steps through `mint`, `butter` and `peach`, always with words. Under a `title`, a pastel can also be a highlighter stroke: a flat band over the lower 45% of the line, behind ink text. Never set text in a pastel.
- `wave` is decoration only (the wavy underline under the last words of the headline or a section heading, which are `violet`). Give it room so it never touches the next line: on a section heading, which may wrap, a 1.3 line height, the wave 3px thick and 7px below the text, and 10px before the next block; on the headline, 5px thick and 12px below, on its last line only. `line` is a hairline only (under the tabs, between `Disclosure` rows, whose ink circle is the control); the edge of anything you can click is `ink`, or `line-strong` for an unselected tile or chip.
- `danger` and `success` always come with words and an icon.
- One theme for now (Argia, light). Dark mode is not designed yet.
- A page may have one `ink` band with `on-ink` text (the stats on the home page). On it, the eyebrow and the highlighted heading words turn `lilac`, and cards stay `surface-raised` with `ink` text.

### Type

- **Unbounded** (`--font-display`) for the headline (`display-xl`), section headings (`display-lg`), item titles in a section list (`title`), the wordmark (`wordmark`), sticker and stamp text (`sticker`) and eyebrows (`eyebrow`). Only there: never for body copy or controls.
- **DM Sans** (`--font-body`) for everything else: `lead` under the headline, `body`, `label`, `button`, `small`, `caption`.
- Hex values in `code` (system monospace).
- Both families are self-hosted variable fonts (Latin subset, SIL OFL), never loaded from the Google Fonts CDN: Unbounded 600–800 and DM Sans 400, 500 and 700 are the weights in use.
- The headline breaks into one short sentence per line and drops to 40px on phones; section headings drop to 32px.

### Shape, borders and depth

- No shadows anywhere. Depth comes from `stroke-firm` ink outlines, `stroke-perforation` dashed tear lines and slight rotations (the hero sticker 4°, stamps -14°).
- Radii: `radius-xs` for the checkbox; `radius-pill` for buttons, inputs, tags, chips, switches and segmented controls; `radius-md` for option tiles and text areas; `radius-lg` for the QR sticker; `radius-xl` for the ticket card.
- The dashed perforation belongs to the generator (`TicketCard`) and the sticker stub (`QrSticker`). Don't use it as a generic divider.

### Spacing and layout

- Content sits in a 1200px column with a `space-6` gutter (`space-4` on phones).
- QR generator hero (`/qr-sortzailea`): copy on the left, a tilted `QrSticker` with a `Stamp` on the right; they stack on phones.
- The generator is one `TicketCard`: steps 1 (Edukia) and 2 (Diseinua) on the left, step 3 (Deskarga) on the peach side.
- Step 1 opens with the QR type as `ChoiceChips` ("Zer partekatu nahi duzu?", Esteka selected), then that type's fields. Two short fields share a row (`space-5` apart) from 480px; long and optional parts go in `Disclosure` rows.
- The peach side shows the preview, then the "Eskaneatzean:" line with the `scan` icon, then the `DensityMeter`, the format and the download button. No phone mock-ups: the real code and one sentence say more.
- Below it, the manifesto: an eyebrow, a `display-lg` heading and one `ink-muted` line on the left; on the right a numbered list between `stroke-firm` ink rules, each item a `title` with a pastel highlighter (in the order `mint`, `butter`, `lilac`, `peach`) and one `ink-muted` sentence. It stacks on phones.
- Gaps follow the spacing scale: `space-3` between tiles, `space-5` inside the download side, `space-7` between steps, `space-8` card padding.

### Site pages

The home page and the pages around it (features, how to use it, examples) follow the "Hasiera" artboard on the page-designs canvas. Their parts aren't components yet: build each in `src/shared/ui/` when a page needs it, and document it here then.

- **Header:** `Logo`, then the links Ezaugarriak, Nola erabili, Adibideak and QR sortzailea, then "Hasi saioa" (`outline`) and "Eskuratu zure esteka" (`secondary`). It wraps on phones.
- **Claim field:** the `UrlField` shape with an ink "kode.eus/" chip and a "zure-izena" placeholder, followed by the primary "Eskuratu zure esteka" button. It opens the home hero and closes the page on a `lilac` band.
- **Home hero:** copy on the left; on the right, a tilted sample bio page (a white card with `radius-lg`, a `lilac` header with avatar, name and social icons, then pill buttons) with one pastel stat chip overlapping its edge. Sample pages and numbers are always marked as examples.
- **Sticker sheet:** a `surface-raised` panel with a dashed `stroke-firm` ink edge and `radius-xl`, holding pastel pill stickers, each with a white icon circle and a tilt between -2.5° and 2.5°. Mix the fills (`lilac`, `butter`, `mint`, `peach`, white) in an irregular order, so no colour lines up from one row to the next. Used for "Norentzat?".
- **Tool cards:** three `surface-raised` cards in a row, each with a pastel picture box (`radius-md`, `stroke-soft` ink edge) above a `title` and an `ink-muted` paragraph.
- **Stats band:** the `ink` band, with stat cards (label, a `display` figure, the change in `success`), source bars in `violet` on `line`, and privacy promises each behind a `mint` check circle.
- **Footer:** the wordmark and a line about KODE, then columns (Produktua, Laguntza, Legezkoa) with eyebrow titles and bold links; under a `line` rule, the free-software line on the left and the author line on the right, in `caption` size and `ink-subtle`.

### States and motion

- Focus: a solid `stroke-focus` ring in `violet`, offset 2px, on every control.
- Selected: tiles and chips turn `butter` with a firm ink border; segments and the https chip fill with `ink`; swatches get a white gap and an ink ring; tabs get a 4px `violet` underline; a switch fills `mint`; a checkbox fills `mint` with an `ink` check; an open `Disclosure` fills its circle with `ink`.
- Disabled buttons turn dashed and `ink-subtle` on `surface`; always explain why next to them.
- Text links are `ink` and underlined, and turn `violet` on hover. In the footer they are bold with no underline.
- Hover lifts buttons 1px and a switch's knob slides; that is all the motion, and it is off under `prefers-reduced-motion`.

## Iconography

- `Icon` draws inline stroke icons on a 24px grid: 2.4px round strokes in `currentColor`, no fills. The set covers the interface (`link`, `download`, `warning`, `check`, `error`, `none`, `plus`, `chevron-down`, `scan`) and one icon per QR type; add new ones in the same style.
- Social networks use Tabler Icons' outline brand set (MIT), drawn at 2px in ink like everything else, never in brand colours. Each one is listed in ASSETS.md.
- Frame and shape choices use small ink line drawings of the option itself (see `OptionTiles`), not icons from a library.
- The logo mark (Logos group) is four rounded QR corner squares in `lilac`, `butter`, `mint` and `ink`, each with an inner square. Never redraw it; use `Logo`.

## The QR code itself

- Modules in `ink` (or the person's colour) on white, finder corners optionally in `violet`. Keep at least four modules of quiet zone around the code inside any frame.
- Warn with a `Notice` when the code colour is lighter than its background or the contrast between them is below 3:1.
- A static code holds its content directly: nothing is hosted, so it can't change after printing. Long content makes it denser; the `DensityMeter` says when to shorten it or print bigger.
- A dynamic code holds a short link, `HTTPS://KODE.EUS/Q/<CODE>` in capitals, which QR's alphanumeric mode packs into fewer modules. Its destination can change after printing, and every scan is counted.
