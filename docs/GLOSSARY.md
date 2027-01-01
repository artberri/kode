# Glossary

The agreed names for KODE's domain concepts: what each one means, and the identifier the code uses for it. Plans, pull requests and code use each term exactly as written here. Code is in English and the site in Basque, so each entry gives the identifier, and a Basque name when the concept is shown to people.

## Adding or changing a term

- **Domain concepts only.** This is not a dictionary of the app's words: form fields, labels and UI state stay out. A concept's fields are named in its entry only where a name could be mistaken for another concept.
- **An entry is a definition, the code identifier with its file, the Basque name and any names to avoid.** A concept the site never shows (in copy, download names or URL fragments) gets `Basque: none`, as Payload does. Point at the file, not a line: lines move.
- **One `###` heading per term, in alphabetical order**, so `grep '^### '` lists them.
- **Define a term once, in the narrowest glossary that owns it.** When another slice gets its own glossary, link it from here; a word that means something else there says so in both.
- **A kind, state or other member of a set belongs to its concept's entry**, not an entry of its own.
- **The Basque name is confirmed by the user** before the entry is written, and only asked for when the concept is shown to people: never translate a concept that stays in the code. Where the code maps one name to the other in a table, such as `TYPE_NAMES` in `download-step.tsx`, the entry points at it.
- **Rename pending:** a rename agreed before the code follows. The entry takes the agreed name and a `**Rename pending:**` line naming the identifiers still on the old name and the plan that renames them; the rename removes the line. Code and glossary disagreeing without that line is a bug in the glossary.
- **Planned terms** go under `## Planned terms`, with a definition and no identifier, until the phase that builds them moves them up. **Open naming decisions** go under `## Open naming decisions`, with a proposal, until a plan settles them.

- **When entries are written:** the phase that introduces a concept's code writes its entry, in the same commit, so the glossary only describes code that exists.

## Terms

### Abuse report

A report someone sends about a short link that leads somewhere harmful, kept for review: the link's id, a reason, an optional description of at most 1,000 characters and when. It keeps nothing about the reporter, and goes with its link when the link is deleted; it is about the link, so the owner's data export leaves it out. The reasons are `ReportReason`, one of `REPORT_REASONS`: `fraud`, `malware`, `spam` and `other`. Code: `AbuseReport`, an immutable class ([src/short-links/domain/abuse-report.ts](../src/short-links/domain/abuse-report.ts)), kept through `AbuseReportRepository` ([src/short-links/application/abuse-report-repository.ts](../src/short-links/application/abuse-report-repository.ts)) and made by `ReportShortLink` ([src/short-links/application/report-short-link.ts](../src/short-links/application/report-short-link.ts)). Basque: _Salaketa_; the reasons _Iruzurra_, _Software kaltegarria_, _Spam_ and _Beste bat_.

### Account

A person's place in KODE, known by one email address, which owns everything they make. Its address is trimmed, lowercased and ASCII only, an internationalised domain in punycode. Code: `Account`, an immutable class ([src/accounts/domain/account.ts](../src/accounts/domain/account.ts)), kept through `AccountRepository` ([src/accounts/application/account-repository.ts](../src/accounts/application/account-repository.ts)); its address is an `EmailAddress`, from `parseEmailAddress` ([src/accounts/domain/email-address.ts](../src/accounts/domain/email-address.ts)). Never `user`. Basque: _Kontua_.

### Blocklist

The domains and URLs that public lists give as phishing, malware or scams, which the jobs Worker downloads each night and keeps by feed in D1 (`BlocklistEntry`, `BLOCKLIST_FEEDS`, [src/short-links/domain/blocklist.ts](../src/short-links/domain/blocklist.ts)). A destination is on it when its host, or a domain its host belongs to, is a listed domain, or when its host is a listed URL's and its path starts with that URL's; a shared host such as `github.io` never matches as a whole. The matching is `isListed` ([src/short-links/domain/blocklist-matching.ts](../src/short-links/domain/blocklist-matching.ts)), behind `DestinationChecker`. Basque: none.

### Campaign

The optional `utm_source`, `utm_medium` and `utm_campaign` a short link adds to its destination when it redirects, kept apart from the destination: each is trimmed and at most 100 characters, and replaces the same parameter if the destination has it, leaving every other parameter, their order and the fragment as they were. Code: `Campaign`, `parseCampaign` and `destinationWithCampaign` ([src/short-links/domain/campaign.ts](../src/short-links/domain/campaign.ts)). Basque: _Kanpaina_; its fields _Iturria_ (source), _Hedabidea_ (medium) and _Kanpaina_ (campaign).

### Contact

A person's card, saved to the phone's contacts as a vCard 3.0. It needs a first name; the rest is optional, and its phone, email and web address follow the rules of Telefonoa, E-maila and Esteka. Its web address is `website`, not `link`, which is the Esteka content type. Code: the `contact` member of `QrContent` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), and `encodeContact` ([src/qr-code/domain/content/contact.ts](../src/qr-code/domain/content/contact.ts)), which escapes its values with `escapeText` ([src/qr-code/domain/content/escape-text.ts](../src/qr-code/domain/content/escape-text.ts)). Basque: _Kontaktua_.

### Content

What people filled in for one content type, as they typed it. Code: `QrContent` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)). Basque: _Edukia_.

### Content type

The kind of content a code holds, which decides how it is encoded and what scanning it does. Its kinds are `QR_CONTENT_TYPES`: link (_Esteka_), text (_Testua_), phone (_Telefonoa_), whatsapp (_WhatsApp_), sms (_SMSa_), email (_E-maila_), wifi (_Wifi_), contact (_Kontaktua_), event (_Ekitaldia_, never _Gertaera_), location (_Kokapena_) and social (_Sare sozialak_). Each kind's download file name comes from its `download_name_<type>` message, which `TYPE_NAMES` ([src/qr-code/infrastructure/ui/download-step.tsx](../src/qr-code/infrastructure/ui/download-step.tsx)) maps it to. Code: `QrContentType` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)). Basque: none for the concept; each kind by its own name.

### Dashboard

The signed-in part of KODE, where a person will manage their short links, bio page and stats. It has its own host, `app.kode.eus` (`app.localhost` under `next dev`), which serves every path from the internal `dashboard` segment; `/dashboard/…` on the site redirects there. Its sections are Hasiera, Editorea, Laburdurak, QR kodeak, Estatistikak and Ezarpenak; on phones the bar at the bottom has room for five buttons, so the last, "Gehiago", lists the tools that don't fit (Laburdurak and QR kodeak). Code: the `src/app/dashboard/` segment, `SectionNav` ([src/app/dashboard/(signed-in)/section-nav.tsx](<../src/app/dashboard/(signed-in)/section-nav.tsx>)) over `DashboardNav` ([src/shared/ui/dashboard-nav.tsx](../src/shared/ui/dashboard-nav.tsx)), and `appHostFor` and `hostRouting` ([src/shared/routing/host-routing.ts](../src/shared/routing/host-routing.ts)). Basque: _Arbela_; the fifth button, _Gehiago_.

### Data export

A copy of everything personal KODE holds about one account, downloaded as JSON from its settings: what the person gave and what was observed about them, never a secret, and never visit stats. Each slice gives its own part under a key of its own, `ExportPart`, put together by `assembleExport` ([src/app/dashboard/(signed-in)/ezarpenak/esportatu/data-export.ts](<../src/app/dashboard/(signed-in)/ezarpenak/esportatu/data-export.ts>)); the accounts slice's part is `ExportAccountData` ([src/accounts/application/export-account-data.ts](../src/accounts/application/export-account-data.ts)), and the short-links slice's, under `shortLinks`, `ExportShortLinkData` ([src/short-links/application/export-short-link-data.ts](../src/short-links/application/export-short-link-data.ts)), and the qr-code slice's, under `qrDesigns`, `ExportQrDesignData` ([src/qr-code/application/export-qr-design-data.ts](../src/qr-code/application/export-qr-design-data.ts)). Basque: _Zure datuak_; the file is `kode-datuak-<YYYY-MM-DD>.json`.

### Density

How many modules a side a code has, and the level that says how easily it scans: light up to 45 modules, medium up to 69, dense above. Code: `DensityMeter` and its `LEVELS` ([src/shared/ui/density-meter.tsx](../src/shared/ui/density-meter.tsx)). Basque: _Dentsitatea_; a module is a _modulu_; the levels _Arina_, _Ertaina_ and _Trinkoa_.

### Destination

The address a short link leads to: an `http` or `https` URL with a host that has a dot, no user name or password before its host, at most 2,048 characters, never an IP address (`ip-address`), never on another URL shortener (`other-shortener`), and never one of KODE's own short links. Typed without a scheme it gets `https://`, and it is kept as the URL parser normalises it: a lowercase host, an accented domain in punycode. Code: `Destination` and `parseDestination` ([src/short-links/domain/destination.ts](../src/short-links/domain/destination.ts)). Never `url` or `link`. Basque: _Helmuga_.

### Domain event

A past-tense fact one slice publishes and other slices handle, as plain, typed data: `account.deleted`, which every slice that holds an account's data handles by deleting it, and `short-link.deleted`, which the qr-code slice handles by deleting the link's saved design ([decision 0021](decisions/0021-in-process-domain-events.md), [decision 0031](decisions/0031-data-across-slices.md)). Code: `DomainEvent`, `AccountDeleted` and `ShortLinkDeleted` ([src/shared/events/domain/domain-event.ts](../src/shared/events/domain/domain-event.ts)), published through `EventPublisher` ([src/shared/events/application/event-publisher.ts](../src/shared/events/application/event-publisher.ts)), whose handlers are wired in [src/app/dashboard/events.ts](../src/app/dashboard/events.ts). Never `event` alone, which is the Event content type. Basque: none.

### Dynamic QR code

A short link's QR code. It holds `HTTPS://KODE.EUS/Q/<CODE>` in alphanumeric mode, so the link's destination can change after printing and each scan reaches `/q/`. Code: `linkQrPayload` ([src/qr-code/domain/link-qr-payload.ts](../src/qr-code/domain/link-qr-payload.ts)). Basque: _QR kode dinamikoa_, or _QR kodea_ where the context says it.

### Email challenge

A 6-digit code sent to an address to prove who owns it, valid 15 minutes and used once, only in the browser that asked, which holds the challenge's id in a cookie; completing it deletes it. There is no link ([decision 0025](decisions/0025-sign-in-by-code-only.md)). It compares at most five typed codes, each counted before it is compared; after them it is dead. A new request for the address deletes it. It is stored as the code's HMAC, never as sent. Its purposes are `CHALLENGE_PURPOSES`: sign-up, sign-in, reauthentication and email-change. Code: `EmailChallenge`, an immutable class ([src/accounts/domain/email-challenge.ts](../src/accounts/domain/email-challenge.ts)), kept through `EmailChallengeRepository` ([src/accounts/application/email-challenge-repository.ts](../src/accounts/application/email-challenge-repository.ts)), its code from `drawChallengeCode` ([src/accounts/domain/challenge-code.ts](../src/accounts/domain/challenge-code.ts)), made and emailed by `sendChallenge` ([src/accounts/application/send-challenge.ts](../src/accounts/application/send-challenge.ts)). Basque: none (the copy calls the code _egiaztapen-kodea_).

### Event

Something on a date, added to the phone's calendar: a title and a start, which it needs, an optional end, place, description and web address, or whole days. Its times are floating local times, read as the scanning phone's own clock time, and the page names the browser's time zone they were typed in. Where it happens is `place` and its web address `url`, not `location` and `link`, which are the Kokapena and Esteka content types. Code: the `event` member of `QrContent` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), and `encodeEvent` and `moveStart` ([src/qr-code/domain/content/event.ts](../src/qr-code/domain/content/event.ts)). Basque: _Ekitaldia_, never _Gertaera_; all day _Egun osoa_.

### Hit

One visit to a short link or bio page, recorded once, with only the fields [STATS_PRIVACY.md](STATS_PRIVACY.md) lists: never the IP address, the full user agent or a referrer's path. Its kinds are `click` (a short link reached at `/k/`), `qr` (a short link reached at `/q/`, through a QR code), `button` (a bio page button that leads straight to its destination, built with the bio pages) and `view` (a bio page, built with the bio pages). A visit by a known bot, a link-preview fetcher or a request with no user agent is recorded and flagged as a bot; an in-app browser (Instagram, TikTok…) is a person. Code: `Hit` and `HitKind` ([src/stats/domain/hit.ts](../src/stats/domain/hit.ts)), written through `HitRecorder` ([src/stats/application/hit-recorder.ts](../src/stats/application/hit-recorder.ts)) by `RecordHit` ([src/stats/application/record-hit.ts](../src/stats/application/record-hit.ts)); its Analytics Engine layout is `HIT_BLOBS`. Never `event`, which is the Event content type. Basque: _Bisita_; a `click` is a _Klika_, a `qr` an _Eskaneatzea_; `button` and `view` are named with the bio pages.

### Hit totals

A link's stored counts for one hour or one UTC day and one kind of hit (`click`, `qr`, `button`, `view`, or `all` of them), the hour's with a breakdown per field that keeps its 100 commonest values and adds the rest up as `*other*`. The jobs Worker's roll-up replaces them from the recorded hits, never adding to them, and they are deleted with their link, their account or after 25 months. Code: `HourlyTotals` and `DailyTotals` ([src/stats/domain/hit-totals.ts](../src/stats/domain/hit-totals.ts)), kept through `HitTotalsRepository` and written by `RollUpHits`. Basque: none.

### Location

A place, opened in a map: given by its address, as the map would search it, or by its coordinates, a latitude from -90 to 90 and a longitude from -180 to 180 in decimal degrees, typed with a comma or a point. How it is given is `LocationMode`, one of `LOCATION_MODES`: address (_Helbidea_) and coordinates (_Koordenatuak_). The map is `LocationMap`, one of `LOCATION_MAPS`: google-maps (_Google Maps_) and openstreetmap (_OpenStreetMap_). An event's place is `place`, not a location. Code: the `location` member of `QrContent`, with `mode`, `address`, `latitude`, `longitude` and `map` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), and `encodeLocation` ([src/qr-code/domain/content/location.ts](../src/qr-code/domain/content/location.ts)). Basque: _Kokapena_; the latitude _Latitudea_, the longitude _Longitudea_.

### Payload

The text a code holds once its content is encoded, at most 1,000 UTF-8 bytes. Encoding ends empty, invalid with its problems, or valid. Code: `EncodedContent` and `ContentEncoding` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), `encodeContent` ([src/qr-code/domain/encode-content.ts](../src/qr-code/domain/encode-content.ts)). Basque: none.

### Phone number

A number in international format: a country (ISO 3166-1 alpha-2), whose calling code goes in front, and the national number, without a trunk 0. The country starts on the browser's default. Code: `parsePhoneNumber` ([src/qr-code/domain/phone-number.ts](../src/qr-code/domain/phone-number.ts)), the calling codes in [src/qr-code/domain/countries.ts](../src/qr-code/domain/countries.ts) and `defaultCountry` ([src/qr-code/domain/default-country.ts](../src/qr-code/domain/default-country.ts)). Basque: _Telefono-zenbakia_; the country _Herrialdea_, the calling code _aurrezenbakia_.

### QR code

The code KODE draws from a payload and a design. Code: `QrMatrix` ([src/qr-code/domain/qr-matrix.ts](../src/qr-code/domain/qr-matrix.ts)), `renderQrSvg` ([src/qr-code/domain/render-qr-svg.ts](../src/qr-code/domain/render-qr-svg.ts)). Basque: _QR kodea_.

### QR design

Everything people choose about how a code looks (frame, dots, corners, colours and frame text), which a short link keeps as its saved design, in a stored shape that has a version, so later designers can change their options without breaking saved designs ([decision 0035](decisions/0035-saved-qr-designs.md)). Code: `QrDesign` ([src/qr-code/domain/qr-design.ts](../src/qr-code/domain/qr-design.ts)); saved, `LinkQrDesign` ([src/qr-code/domain/link-qr-design.ts](../src/qr-code/domain/link-qr-design.ts)), kept through `LinkQrDesignRepository` by the link's code; the version, `QR_DESIGN_VERSION`, with one frozen type per version and `upgradeStoredDesign` ([src/qr-code/domain/stored-design/index.ts](../src/qr-code/domain/stored-design/index.ts)). A design that can't be read (a corrupt row, a newer version, one that fails today's checks) is `unreadable`. Basque: _Diseinua_; the version has none.

### QR generator

The free, account-free tool on the site that makes static QR codes in the browser. Code: `QrGenerator` ([src/qr-code/infrastructure/ui/qr-generator.tsx](../src/qr-code/infrastructure/ui/qr-generator.tsx)). Basque: _QR sortzailea_.

### Redirect entry

What the redirect Worker reads for a short link's code: the destination with its campaign added, the link's status and its id. A link that exists has one; a deleted link has none. Code: `RedirectEntry` and `redirectEntryOf`, written through `RedirectDirectory` ([src/short-links/application/redirect-directory.ts](../src/short-links/application/redirect-directory.ts)). Basque: none.

### Reserved word

A name no username can take, because a site page, a language, a system path, a top-level file or folder of the site, or a planned path uses it. It is computed from the slug table and fixed lists, never kept by hand, and checked ignoring case and surrounding spaces. Code: `reservedWords` and `isReservedWord` ([src/shared/routing/reserved-words.ts](../src/shared/routing/reserved-words.ts)). Basque: _Hitz erreserbatua_.

### Session

One browser signed in to one account, from sign-in until it expires or signs out: 14 days from its last use, renewed on use at most once a day, and never more than 90 days from sign-in. It remembers when it signed in. The browser's cookie holds its secret, which is stored only as a hash. Code: `Session`, an immutable class, with `SESSION_IDLE_MS` and `SESSION_MAX_MS` ([src/accounts/domain/session.ts](../src/accounts/domain/session.ts)), kept through `SessionRepository` ([src/accounts/application/session-repository.ts](../src/accounts/application/session-repository.ts)). Basque: _Saioa_.

### Short link

A short address on `kode.eus` (`/k/<code>`, or `/q/<code>` when reached through a QR code) that redirects to a destination its owner can change, with an optional title and campaign. Its states are `ShortLinkStatus`: `active` (_Aktibo_), `paused` (_Etenda_) and `blocked` (_Blokeatuta_): the nightly re-check blocks a link whose destination is on the blocklist, its visitors go to `kode.eus/esteka-blokeatuta`, it can't be paused or resumed, and only an edit to a destination that is not listed makes it active again. A bio page button will be a short link with a bio page. Code: `ShortLink`, an immutable class, and `parseShortLinkTitle` ([src/short-links/domain/short-link.ts](../src/short-links/domain/short-link.ts)). Never `link`, which is the Esteka content type. Basque: _Esteka laburdura_, or _Laburdura_; the product is the _Esteka laburtzailea_.

### Short link code

The part of a short link's address after `/k/` or `/q/`: 6 random characters, or one the owner chose (4 to 30), lowercase, fixed for good and never reused. Code: `ShortLinkCode`, `drawShortLinkCode`, `parseShortLinkCode` and `RESERVED_CODES` ([src/short-links/domain/short-link-code.ts](../src/short-links/domain/short-link-code.ts)). Basque: _Helbide laburra_ (the form's label).

### Site page

A page of KODE's own website (home, features, how to use it, legal pages, the QR generator), as opposed to a bio page. Each has an `id` and a slug per language, its path segment there (`prezioak`, `precios`, `pricing`); a page can also reserve alternate slugs it doesn't serve. Code: `pages` and `slugsOf` ([src/shared/routing/pages.ts](../src/shared/routing/pages.ts)). Basque: none.

### Social profile

A person's profile on one social network, given by its username, which the code turns into the profile's link over https. The networks are `SocialNetwork`, one of `SOCIAL_NETWORKS`: instagram, tiktok, youtube, x, facebook, linkedin, mastodon, bluesky, telegram and twitch, each named by its brand. A leading "@" is dropped and a pasted profile link of the chosen network is reduced to its username. On Mastodon the link's host is the person's `server` ("mastodon.eus"), and "@izena@mastodon.eus" typed whole gives both. Code: the `social` member of `QrContent`, with `network`, `username` and `server` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), and `encodeSocial` and `splitMastodonAddress` ([src/qr-code/domain/content/social.ts](../src/qr-code/domain/content/social.ts)). Basque: _Sare sozialak_ for the type, _Sare soziala_ for one network; the username _Erabiltzaile-izena_, the server _Zerbitzaria_.

### Terms acceptance

When an account accepted the terms of use, and which version, recorded once, when sign-up creates it: every account has one. The version is the day the terms were published, and a sign-up's email challenge carries the version in force when it was asked for. Code: `termsAcceptedAt` and `termsVersion` on `Account` ([src/accounts/domain/account.ts](../src/accounts/domain/account.ts)) and `termsVersion` on `EmailChallenge` ([src/accounts/domain/email-challenge.ts](../src/accounts/domain/email-challenge.ts)), with the version in force in `TERMS_VERSION` ([src/accounts/domain/terms.ts](../src/accounts/domain/terms.ts)). Basque: none.

### Unsafe destination

A destination refused because it is on the blocklist: creating a link, or changing its destination or campaign, answers the destination field with the reason `unsafe-destination`, and the form never says which list matched. Basque: only the form's message, no term.

### WiFi network

The network a Wifi code joins: its name, how it is secured, its password and whether it hides its name. The name keeps its spaces and holds at most 32 UTF-8 bytes. The security is `WifiSecurity`, one of `WIFI_SECURITIES`: wpa (_WPA/WPA2/WPA3_), wep (_WEP_) and open (_Irekia_), which holds no password. Code: the `wifi` member of `QrContent`, with `ssid`, `security`, `password` and `hidden` ([src/qr-code/domain/qr-content.ts](../src/qr-code/domain/qr-content.ts)), and `encodeWifi` ([src/qr-code/domain/content/wifi.ts](../src/qr-code/domain/content/wifi.ts)). Basque: _Wifi sarea_; its name _Sarearen izena_, the security _Segurtasuna_, a hidden network _sare ezkutua_.

### Daily salt

The random key of one UTC day that turns a visitor into that day's hash: made ahead by the jobs Worker's daily run, kept in KV as `stats-salt:<YYYY-MM-DD>`, and gone when its day ends, after which no hash can be tied to anyone. Code: `DailySalt` ([src/stats/domain/daily-salt.ts](../src/stats/domain/daily-salt.ts)), kept through `DailySaltStore` and made by `PrepareDailySalts`. Basque: none.

### Daily visitor

One person counted once per day on one short link or bio page, through the daily visitor hash: `hash(salt + IP address + user agent + link id)`, kept as the `visitor` field of a hit ([STATS_PRIVACY.md](STATS_PRIVACY.md)). Never summed over days: there is no weekly or monthly visitor. Code: `visitorHash` ([src/stats/domain/visitor-hash.ts](../src/stats/domain/visitor-hash.ts)), and the `visitors` of the daily totals, the distinct hashes of a day per kind and for the link as a whole. Basque: _Bisitari bakarra_.

## Planned terms

### Bio page

A person's public page on `kode.eus/<username>`, a "link in bio" page: their name, picture and bio, and a list of buttons, each a short link. Code: the planned `bio-pages` slice. Basque: _Esteka-orria_, or just _Orria_ where the context makes it clear; never _Bio orria_.
