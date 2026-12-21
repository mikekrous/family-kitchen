# Family Kitchen

A phone app that helps one household track pantry staples, leftovers, dietary rules, receipts and a shared shopping list. About seven users, all adults, mostly non-technical. One maintainer, who wants to touch it about once a month.

## How it fits together

Installed web app (`web/`, GitHub Pages) → Apps Script API (`server/`) → Google Sheet, Calendar, Drive, Gmail and Gemini. Only Apps Script touches data or Gemini. Details: `docs/architecture.md`.

## Commands

- `npm run check`: types, tests, build and privacy scan. Run it before saying work is done.
- `npm run test:safety`: allergen guard only
- `npm run deploy:dev`: update the test copy
- Releases to the family go through `/release`, which only the maintainer starts.

## Rules that never bend

1. **Allergy safety is code, not AI.** Food names, suggestions and AI-written text pass through `server/src/safety/allergenGuard.ts` on the server before anyone sees them. Doubt means "not verified". Never show the word "safe". Never loosen the guard or its tests to make something pass; stop and explain instead.
2. **This repo is public.** No real names, emails, allergens, IDs or keys in code, docs, tests, commit messages or issues. Use the made-up family in `tests/fixtures.ts`. Real details stay in `private/`, which is never committed.
3. **Gemini never says who is asking.** Identity and role come from the verified session. The server checks role and `callableBy` for every tool call.
4. **Every write** takes the script lock, checks the role, honours its `Request_ID`, and logs before and after to `Activity_Log`. Never call Gemini while holding the lock.
5. **Nothing about the family is hardcoded.** People, rules, model IDs and limits come from the Sheet.
6. **Buttons work without AI.** If Gemini is down, everything except chat, receipt reading and new meal ideas still works.

## How to work here

- Find the current step in `docs/roadmap.md` and do only that step. Tick it when its "done when" line is met.
- Put logic in plain functions with no Google calls, and test those. Keep `SpreadsheetApp`, `UrlFetchApp` and similar in thin wrappers.
- Write the failing test first for anything touching safety, dates, quantities, roles or undo.
- Use Gemini's structured output. Never parse free text from it.
- If a doc and the code disagree, or a step conflicts with a rule above, ask rather than guess.
- Check current Google docs before relying on a quota, model ID, price or API shape. Never hardcode a model ID.
- Record decisions that would be costly to reverse in `docs/decisions.md`.

## Where to look

| Topic | File |
| --- | --- |
| Goals, people, how success is measured | `docs/product.md` |
| Sign-in, requests, speed, offline | `docs/architecture.md` |
| Allergen guard | `docs/allergy-safety.md` |
| Sheet tabs and columns | `docs/schema.md`, `server/src/sheet/schema.ts` |
| Agent tools | `docs/tools.md`, `server/src/tools.ts` |
| Screens and behaviour | `docs/screens.md` |
| Errors, backups, cost, monthly care | `docs/operations.md` |
