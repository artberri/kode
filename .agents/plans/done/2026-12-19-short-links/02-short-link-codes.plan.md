<!-- Board: ./board.md -->

# Plan: Short-link codes

**Issue:** #16 (epic #15)

**Autopilot:** on

## Goal

The rules of a short link's code, as pure domain in a new `short-links` slice: drawing a random code, checking a code someone chose, and the codes KODE keeps for itself. No storage yet: plan 03 decides whether a code is taken.

## Behaviour

- **B1.** A random code has 6 characters, each from `23456789abcdefghjkmnpqrstuvwxyz` (31 characters, no lookalikes). — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, draws 6 characters of the alphabet.
- **B2.** Every character of the alphabet is equally likely: the draw rejects random values past the largest multiple of 31 instead of using a plain modulo. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, draws again past the last multiple of 31.
- **B3.** A chosen code is trimmed and lowercased, then accepted when it has 4 to 30 characters from `a-z`, `0-9` and `-`, with no hyphen first, last or next to another. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, parseShortLinkCode, accepts.
- **B4.** A chosen code shorter than 4 or longer than 30 characters is refused as `too-short` or `too-long`. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, parseShortLinkCode, refuses too-short and too-long.
- **B5.** A chosen code with any other character (a space, `_`, `.`, an accented letter such as `ñ` or `á`, an emoji) is refused as `invalid-characters`. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, parseShortLinkCode, refuses invalid-characters.
- **B6.** A chosen code with a hyphen first, last or doubled is refused as `bad-hyphen`. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, parseShortLinkCode, refuses bad-hyphen.
- **B7.** A reserved code is refused as `reserved`, whatever its case: `kode`, `kodeeus`, `admin`, `api`, `app`, `www`, `salatu`, `laguntza`, `help`, `login`, `sartu`, `esteka-etenda`, `esteka-blokeatuta`. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, parseShortLinkCode, reserves each code.
- **B8.** A random code always passes the chosen-code rules, so a person may keep or retype it. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, always draws a code that passes the chosen-code rules.
- **B9.** A code in its QR form (`HTTPS://KODE.EUS/Q/` followed by the code in capitals) uses only characters of QR's alphanumeric mode, for random and chosen codes alike. — _proved by:_ `src/short-links/domain/__tests__/short-link-code.test.ts`, qrUrlOf, uses only QR alphanumeric characters.

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Codes).
- [URLS.md](../../../docs/URLS.md): Short link codes, QR codes and the uppercase trick, Usernames (the same character rules).
- [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md): Dynamic QR codes (the custom short link, deferred until now).

### Key files

| Area             | Files                                                                                                                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A domain example | [src/accounts/domain/challenge-code.ts](../../../src/accounts/domain/challenge-code.ts) (`drawChallengeCode(randomUint32)`), [src/accounts/application/random.ts](../../../src/accounts/application/random.ts) |
| Reserved words   | [src/shared/routing/reserved-words.ts](../../../src/shared/routing/reserved-words.ts) (usernames; the code list is separate)                                                                                   |
| New              | `src/short-links/domain/short-link-code.ts`, `src/short-links/domain/__tests__/short-link-code.test.ts`                                                                                                        |

### Terms

- **Short link code** (new): the part of a short link's address after `/k/` or `/q/`: 6 random characters, or one the owner chose (4–30), lowercase, fixed for good and never reused. Code: `ShortLinkCode`, `drawShortLinkCode`, `parseShortLinkCode`, `RESERVED_CODES` (`src/short-links/domain/short-link-code.ts`). Basque: _Helbide laburra_ (the form's label). Glossary: `docs/GLOSSARY.md`. Phase 1.

### Contracts

- `type ShortLinkCode = string & { readonly __brand: "ShortLinkCode" }`.
- `drawShortLinkCode(randomUint32: () => number): ShortLinkCode`.
- `parseShortLinkCode(input: string): { status: "valid"; code: ShortLinkCode } | { status: "invalid"; reason: "too-short" | "too-long" | "invalid-characters" | "bad-hyphen" | "reserved" }`.
- `qrUrlOf(code: ShortLinkCode): string`, `HTTPS://KODE.EUS/Q/<CODE>`.

## Open questions and risks

| #   | Question or risk                | Source   | Affects | Status                                                                                                                                                                  |
| --- | ------------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Custom codes widen the MVP.     | Planning | Phase 1 | Resolved: this phase updates MVP.md, URLS.md and FOLLOW_UPS.md                                                                                                          |
| 2   | The Basque name of the concept. | Planning | Phase 1 | Resolved: _Helbide laburra_, the label the user chose; plan 10 reviews all copy                                                                                         |
| 3   | Lint rules for a new slice.     | Planning | Phase 1 | Resolved: `.oxlintrc.json` matches `src/*/domain/**` for every slice; check that the slice rule also covers `src/short-links/` and extend it if it lists slices by name |

## Phase 1: Draw and check short-link codes ✅

**Description:** The `short-links` slice's first module: codes, with unit tests, the glossary entry and the docs that described custom codes as deferred.

**Outside-in TDD checklist:**

- [x] Unit test (B1, B2, B8): `drawShortLinkCode` with a scripted random source, including values past the last multiple of 31
- [x] Unit test (B3, B4, B5, B6, B7): `parseShortLinkCode`, a table of inputs and their results
- [x] Unit test (B9): `qrUrlOf` for a random code and for a chosen code with hyphens and digits, checked against the alphanumeric set

**To-do:**

- [x] Create `src/short-links/domain/short-link-code.ts` with the contracts above
- [x] Update [URLS.md](../../../docs/URLS.md) (Short link codes: chosen codes and their rules, never reused), [MVP.md](../../../docs/MVP.md) (Short links: an optional chosen code) and [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md) (remove the custom short link entry, keep `/izena/<slug>` in ROADMAP phase 3)
- [x] Write this phase's **Terms** to their glossary

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Next step

Plan complete: every phase is ✅.
