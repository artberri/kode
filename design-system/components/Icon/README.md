# Icon

Inline stroke icons on a 24px grid, 2.4px round strokes, drawn in `currentColor`.

- Interface: `link`, `download`, `warning`, `check`, `error`, `none`, `plus`, `chevron-down`, `scan` (the "Eskaneatzean:" line on the download side).
- Dashboard: `home` (Hasiera), `pencil` (Editorea), `chart` (Estatistikak), `settings` (Ezarpenak), `logout` (Amaitu saioa), `selector` (the page switcher), `external-link` (Ireki orria), `arrow-left` (Itzuli, back from a settings step), `trash` (Ezabatu kontua…), `pause` (Tabler's `player-pause`, the badge of the paused-link page) and `qr-code` (Tabler's `qrcode`, QR kodeak and a link's QR kodea tab), from Tabler Icons 3.24.0's outline set (MIT), drawn at 2.4px like the interface icons.
- QR content types: `text`, `phone`, `chat` (WhatsApp), `sms`, `mail`, `wifi`, `contact`, `calendar` (Ekitaldia), `pin` (Kokapena), `share` (Sare sozialak), plus `link` for Esteka.
- Social networks: `brand-instagram`, `brand-tiktok`, `brand-youtube`, `brand-x`, `brand-facebook`, `brand-linkedin`, `brand-mastodon`, `brand-bluesky`, `brand-telegram`, `brand-twitch`. They come from Tabler Icons 3.24.0 (MIT, © Paweł Kuna), outline set, and draw at 2px by default, as Tabler designs them. Keep them in ink like every other icon: never the brand's colours.
- Add new icons in the same style (24px grid, round caps and joins, no fills) rather than pulling in an icon font. A brand we don't have comes from the same Tabler outline set; list it in ASSETS.md with its licence.
- Next to text, leave `label` empty: the icon is hidden from assistive tech and the text carries the meaning.
- Alone (an icon-only control), pass `label` in Basque, or label the control itself.
- Never use emoji as icons.
