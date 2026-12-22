# Decisions

Newest at the bottom. Add a date, the choice, and why.

## 2026-12-21: Keep the plan's design

Apps Script, Google Sheet, Gemini and GitHub Pages stay. Developing in VS Code with Claude Code changes how it is built, not where it runs.

## 2026-12-21: Changes made while turning plan v2 into this repo

| # | The plan said | Now | Why |
| --- | --- | --- | --- |
| 1 | A meal passes if every ingredient is on file | A person must also have confirmed the ingredients | Gemini can fill in ingredients, so an AI guess could have passed the guard |
| 2 | Guard runs for a visitor when a visit is detected | Severe allergens always apply unless a person says otherwise | A missed calendar entry would have switched the guard off |
| 3 | Guard checks meal suggestions and receipts | It also checks chat replies, leftovers, the list and the digest | Gemini can name a dish in ordinary chat text |
| 4 | Leftovers have only a name | Added `Meal_ID` | The guard had no ingredients to check |
| 5 | Guard arrives in Phase 2 | Built already; used from Phase 1 | Phase 1 already recommends leftovers |
| 6 | Google token on every request | Google once, then our own 60-day session | Google's token lasts about an hour |
| 7 | People found by email | By Google's permanent ID, after a first match by email | Google advises against email as the key |
| 8 | Save in background with retries | Added `Request_ID` | A retry could count a serving twice |
| 9 | Refresh every 15 seconds | Also works offline | Many stores have poor signal |
| 10 | One-tap approve links in email | Links open the app; approve there | Mail scanners open links and could approve by accident |
| 11 | 11 tools | 13: added `getKitchenState` and `manageAdminTable` | Nothing could answer "do we have milk?", or save Admin edits to Aliases and Allergens |
| 12 | Assistant can change Settings | Tap only | A misheard sentence should not change a safety limit |
| 13 | 13 tabs | 14: added Sessions | Needed for 6, and to sign out a lost phone |
| 14 | Freezer pauses the clock | Added `Fridge_Days_Used` and `Location_Since`; removed `Expires_Date` | Nothing recorded the pause |
| 15 | Tests in a Sheet | In the repo | They run with the code and can block a release |
| 16 | One copy | Test copy and family copy | Practice should not touch real data |
| 17 | Monthly backup | Weekly, with restore practice | A month of lost changes is too many |
| 18 | Digest shows credit balance | Shows estimated spend until 0.4 proves otherwise | We have not confirmed the balance can be read by code |
| 19 | Paste `Code.gs` | Built and pushed by script | Repeatable, and rollback works |

## 2026-12-21: Accepted for now

- **Google's `tokeninfo` check at sign-in.** Google recommends it only for debugging and prefers verifying signatures in code. With seven people signing in about every 60 days it is a reasonable start. Revisit if sign-in becomes unreliable.
- **Watch terms look inside longer words.** This causes some false alarms, and we prefer those to a miss.
- **TypeScript, tested on the computer.** Apps Script needs a build step, and in return the safety code is fully testable.

## 2026-12-21: Step 0.1 result, Apps Script is fast enough to continue

A page on GitHub Pages can call the Apps Script test copy and read the reply. All 75 calls worked. "Reading" is 20 health checks, one at a time. "Sending" is 5 `text/plain` posts, the way the app will send requests.

| From | Reading: middle | 9 in 10 within | Slowest | Sending: middle | Slowest |
| --- | --- | --- | --- | --- | --- |
| Computer (page served locally) | 0.66 s | 0.88 s | 1.10 s | 0.63 s | 0.91 s |
| Phone, Wi-Fi | 0.80 s | 1.18 s | 1.37 s | 0.80 s | 1.08 s |
| Phone, mobile data | 0.81 s | 1.11 s | 1.35 s | 0.80 s | 0.83 s |

**Choice:** keep Apps Script and GitHub Pages. The goal is saved within 3 seconds, 9 times in 10.

**Limits of this test:** the script did no Sheet work, took no lock and had one caller. Measure again with real writes in step 1.1. At about 0.8 seconds a call, the app must still show each change at once and save in the background.
