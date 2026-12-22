# Running it

Target: about one short session a month.

## When something breaks

| What happens | What the family sees | What you do |
| --- | --- | --- |
| Gemini is down or out of credit | "The assistant is resting. The buttons still work." | Check credit in AI Studio |
| Google Apps Script is down | "Not saved, tap to retry"; the list still opens | Wait |
| A bad release | Something odd | `npm run rollback:prod -- <version>` |
| Someone loses a phone | | Admin → Signed-in devices → Sign out |
| Bad data | | Undo, or Version history in the Sheet, or a backup |

Admins get an email at once if saving fails repeatedly, the allergen guard errors, or the digest does not run. At most one email an hour for each problem.

## Cost

Gemini is prepaid. At $0, every API key on that billing account stops. Turn on auto-reload, and add a $10 budget alert in Google Cloud Billing.

The digest shows **estimated** spend, worked out from logged token counts and the prices in Settings. Step 0.4 checks whether the real prepaid balance can be read by code. Until that is proven, do not promise it on screen.

A daily limit on AI calls in Settings stops a bug from burning the credit.

## Editing the Sheet by hand

Small edits are fine. Sorting, inserting or deleting rows while someone is using the app can put a save on the wrong row, because the app's lock does not apply to people typing in the Sheet. Do that when nobody is using the app. Rows without an ID are ignored.

## Backups

- Weekly copy of the Sheet to a dated file in Drive; keep the last 8.
- Each backup is opened and its row counts compared before the oldest is deleted.
- Twice a year, restore one into the test copy and open the app against it. A backup nobody has restored is only a hope.

## Google limits for a personal account

Checked December 2026: 6 minutes per run, 30 runs at once, 90 minutes a day of scheduled runs, 100 email recipients a day, and 20,000 outside calls a day. The Sheets API, which every save uses, allows 60 saves and 60 reads a minute for the whole family together; reading through `SpreadsheetApp` does not count. One family fits easily. Check again before adding anything that runs often.

## Once a month

1. Read the Monday health lines.
2. Check that no Gemini model in Settings is due to retire: [deprecations](https://ai.google.dev/gemini-api/docs/deprecations). Update prices too.
3. After any model change, run the 30 phrases.
4. Confirm the latest backup is there.
5. Clear old pending edits.
6. `/monthly-check` walks through all of this.

## If the maintainer is away

The second Admin should have: edit access to the Sheet, a printed page with "how to turn the assistant off", and the knowledge that the Sheet works on its own. Everything runs under one Google account, so set up account recovery and Google's Inactive Account Manager.
