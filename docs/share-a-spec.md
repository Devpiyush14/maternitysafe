# NurtureSafe — Share-A: Shareable Verdict Card (one-pager)

**Owner:** Piyush · **Status:** Building · **Date:** 2026-12-14

## Problem
The Share button is a dead stub (flashes a "Q2 feature" toast). Mums already screenshot the
widget to ask a partner or friend "is this one ok?". There is no branded, legible artefact and
no growth loop: every share is a raw screenshot with no NurtureSafe mark and no way back in.

## Goal
Turn any verdict into a clean, branded image the user shares in one tap (WhatsApp-first), so each
share both answers a friend's question and markets NurtureSafe.

## Target user & job
**Desktop-only.** Chrome extensions do not run on Chrome for Android or iOS, so the entire
audience is a woman at her laptop in desktop Chrome/Edge. Job: "Let me show my partner / friend /
OB this product's verdict and where it was checked." Her channels are WhatsApp Web, X, email and
copy-paste — not an installed mobile app.

> Correction: an earlier draft assumed a mobile `navigator.share` → WhatsApp loop. That loop does
> not exist for a Chrome extension. On desktop `navigator.share` only yields the OS sheet
> (AirDrop/Mail/Notes), never WhatsApp/X. Mobile reach needs a different surface — see roadmap.

## Scope (A only)
In: render the current verdict to a PNG and share it through desktop-reachable channels — copy
image to clipboard, WhatsApp Web / X web intents, download. Out: clinician PDF (B), deep-link scan
reopen (C), native mobile share, server, accounts.

## Solution
- Draw a dynamic-height 1080-wide card on `<canvas>` from the live `Classification` — no DOM
  screenshot, no heavy dependency, pixel-consistent output. Height sized by content (measure pass).
- Card content: brand lockup, product name, hero verdict + confidence, count chips, the flagged
  A/B ingredient list (names + category), product domain + disclaimer.
- Channels (chip row under Share):
  - **Copy image** (primary): `ClipboardItem` `image/png` → user pastes the card straight into a
    WhatsApp Web chat or email. Carries the actual image; no file-share API needed.
  - **WhatsApp**: `https://wa.me/?text=<caption+url>` (prefills text; image via Copy above).
  - **X**: `https://twitter.com/intent/tweet?text=…&url=…`.
  - **Download**: PNG to disk.
  - `navigator.share` deliberately not used (desktop OS sheet lacks the channels that matter).
  - Web intents carry text + URL only, so WhatsApp/X copy the image to the clipboard first, then
    open the channel for the user to paste.

## UX
Share button toggles a chip row: **Copy image · WhatsApp · X · Download**. Each action builds the
card synchronously inside the click gesture; a toast confirms (e.g. "Card copied — paste it into
your chat"). No modal, no settings.

## Success metrics
- Share taps / verdict views (activation).
- Shares that complete native share vs fallback.
- (Later, once CTA link is live) installs attributed to shared cards → viral coefficient.

## Risks
- Desktop reach only (extension constraint). Mobile is out of scope for Share-A — tracked in roadmap.
- Web intents can't attach the image → Copy-image is the primary path; WhatsApp/X copy first, then open.
- `ClipboardItem` image write needs a secure context + user gesture → fallback to download + caption-copy.
- Brand fonts may not be loaded in page context → system-font fallback in the canvas.
- CTA has no hosted landing/store link yet → card shows brand + product domain; add install link when published.

## Build checklist
- [x] `src/lib/shareCard.ts` — synchronous canvas → PNG `Blob`; copy-image, download, WhatsApp/X intents.
- [x] `VerdictCard.tsx` — Share toggles a **Copy image · WhatsApp · X · Download** chip row.
- [ ] Real CTA/install link once the extension is on the Chrome Web Store.
