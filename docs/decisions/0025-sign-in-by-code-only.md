# 0025: Sign in with an emailed code only

**Status:** Accepted

## Context

[0018](0018-accounts-and-sign-in.md) gave every email challenge two ways in: a link that works from any browser, through a confirm page whose button POSTs, and a 6-digit code that works only in the browser that asked. The link was meant for the person who reads the email on the device they asked from and wants to click.

Reviewing the sign-in emails and pages before building them (plan 03), the owner found that two ways in at once confuse more than they help: the email asks the reader to choose between a button, a link to copy and a code, and the confirm page is one more screen to explain. The page designs for sign-in (the `Kontua…` artboards) already show the code alone. Nothing is live yet: the sign-in pages don't exist, so no one has signed in with either.

## Decision

- **A challenge has a code and nothing else.** The sign-up, sign-in and sign-in-existing emails carry the 6-digit code and no link that completes the challenge: no button and no link to copy, in either the text or the HTML part. No token is drawn, hashed or stored, and there is no confirm page.
- **The code keeps every rule 0018 gives it:** valid 15 minutes, used once, only in the browser that asked (which holds the challenge id in its cookie), stored as an HMAC-SHA-256 under a Worker secret, five wrong guesses kill it, and every failure reads the same to the person. A new request still voids the earlier challenges for the address.
- **The no-account email is unchanged:** it keeps its link to the sign-up page and carries no code.
- Everything else in 0018 stands: the slice, the separate forms with no enumeration, addresses, sessions, recent sign-in and the sender.

This supersedes the parts of 0018 about the link: the link in the email challenge, its 32-byte token and SHA-256 hash, the confirm page, and the "Sign in when the link is opened" and "A code only" alternatives as reasons.

## Alternatives considered

- **Keep both (0018).** Lets someone click from the device that asked, and sign in from another device with the link. But every email offers a choice, every page has to explain it, and the link brings its own page, token and scanner workaround.
- **A link only.** One click and no typing, but it signs in whichever browser opens it, which needs the confirm page against scanners and previews, and gives no way in when the email is read on another device than the browser that asked, short of opening the link there.
- **A code that works from any browser.** No cookie tying it to the browser that asked, so it works across devices. But then a 6-digit code alone, five guesses at a time, is all that guards an account against anyone who knows the address and keeps asking; the cookie keeps a guesser from completing someone else's challenge.

## Consequences

- One way in: the emails and the pages say one thing, and the code, its page and its tests are the whole of sign-in. The confirm page, the link's use case, its token and the `token_hash` column go.
- Someone who asks on one device and reads the email on another types the code into the browser that asked; there is no way to finish on the device that has the email. The owner accepts this.
- Mail scanners and link previews have nothing to use up, so the scanner trap 0018 designed around is gone.
- The challenge stores one secret, the code's HMAC; losing or rotating the Worker secret still only voids the challenges in flight.
