---
paths:
  - "web/**"
---
# Phone app

- Plain TypeScript with Vite, no UI framework unless `docs/decisions.md` says otherwise.
- Everything in `web/` is public. No family data, not even in sample screens.
- Send requests as `text/plain`, so the browser skips the preflight check that Apps Script cannot answer.
- Show a change at once, then "Saved" or "Not saved, tap to retry". Never drop a change silently.
- The shopping list must open and accept ticks with no signal. Queue changes with their `Request_ID` and send them later.
- Insert data as text, never as HTML.
- Body text 18px or more, tap targets 48px or more, WCAG AA contrast, works at 200% text size. Never use colour alone, above all for allergy warnings.
- Plain words on every button and message. No jargon and no error codes.
- Check on an iPhone and an Android phone, installed to the home screen, before calling a screen done.
