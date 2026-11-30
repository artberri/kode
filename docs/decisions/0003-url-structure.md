# 0003: Bio pages at the root, short links under `/k/`

**Status:** Accepted

## Context

KODE serves three kinds of public URLs from one domain: bio pages, short links and site pages, with site pages in Basque, Spanish and English. They must never collide, and the most valuable addresses should go to what people type and say out loud.

## Decision

- Bio pages: `kode.eus/izena`
- Short links: `kode.eus/k/<code>`; the same link via a QR code: `kode.eus/q/<code>`
- Site pages: reserved Basque slugs at the root (`/prezioak`), other languages under `/es/` and `/en/` with translated slugs
- `kode.eus/@izena` redirects to `kode.eus/izena`
- `kode.eus/izena/…` is kept free for later (custom short links, bio page translations)

## Alternatives considered

- **Short links at the root, bio pages at `/@izena`.** Gives the best addresses to links nobody types, is awkward to say out loud, and makes every random code compete with usernames.
- **Site pages under `/p/`.** Avoids reserved words, but makes marketing URLs longer and less search-friendly. A generated reserved list solves the collision problem instead.
- **Bio pages on subdomains (`izena.kode.eus`).** Harder to say, needs wildcard certificates and makes caching and cookies more complex.

## Consequences

- A generated reserved-word list is required, and the build must fail on collisions with existing usernames.
- 1–2 character usernames are banned, which keeps language codes and prefixes free.
- Details: [URLS.md](../URLS.md)
