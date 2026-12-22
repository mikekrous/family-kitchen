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

## 2026-12-22: Step 0.2 result, Google sign-in works from an Android icon

One Android phone, with the test page installed from Chrome. Sign-in worked from the installed icon, and the test server accepted Google's token. The app still showed as signed in after being closed and after the phone was restarted.

**Choice:** use Google's button with the browser's built-in sign-in (`use_fedcm_for_button: true`). The pop-up method was not needed, so it is untested on a phone.

**Limits of this test:** it covered minutes, not weeks, and the phone only remembered a note that it had signed in. Real 60-day sessions come in step 1.2.

## 2026-12-22: Build on before the iPhone test

No iPhone is available yet, so step 0.3 is postponed and work continues. Google's documentation says iPhones need the redirect method, which GitHub Pages cannot receive, so the pairing code may well be needed.

**What this means for step 1.2:** keep creating a session separate from checking Google's token, so a pairing code can be added without a rewrite.

## 2026-12-22: Step 0.4 first half, Gemini text calls work

Five made-up kitchen messages, sent from Apps Script to `gemini-3.5-flash-lite` with structured output. All five were sorted correctly. The receipt photo is still to be tested.

| Measure | Result |
| --- | --- |
| Time per call | 0.63 to 0.74 s, middle 0.70 s |
| Tokens, all five | 99 in, 151 out, 0 thinking |
| Cost, all five | About $0.0004, at $0.30 per million tokens in and $2.50 out |

**Limits of this test:** real chat sends far more text each time (tools, household data, earlier turns), so it will cost more and may be slower. Five easy messages do not measure accuracy; step 2.2 does.

**Choice: the Interactions API, always with `store: false`.** Google recommends this API for new projects. By default it keeps each request for 55 days, even on the paid tier, so `buildGeminiRequest` always turns that off. The cost is that Google cannot remember a conversation for us, so we send the last 8 turns ourselves, as already planned.

**Prepaid balance:** Google's documentation describes no way to read it by code and says to manage it in AI Studio. The digest keeps showing estimated spend.

## 2026-12-22: Step 1.1, how the app saves

**Choice: save through the Sheets API, read through `SpreadsheetApp`.**

- **Saving:** Google applies a Sheets API batch completely or not at all. The change and its `Activity_Log` entry go in one batch, so a retry can never count twice because the log entry was lost. `SpreadsheetApp` gives no such promise.
- **Reading:** the Sheets API allows 60 reads a minute for the whole family, because everything runs as one account. Our first live test hit that limit. `SpreadsheetApp` has no such limit. Saves still share a limit of 60 a minute.
- **Rejected:** remembering tab IDs between requests. After a restored backup, saves could have gone to the old tab.

**Live test on the test Sheet**, with each save going through the web address, the lock, the Sheet and the log:

| Test | Result |
| --- | --- |
| 10 different saves at once | All 10 counted, no retries, 10.9 s for all of them |
| The same save sent 5 times at once | Counted once |
| 10 single saves, one after another | 1.6 to 3.0 s, 9 in 10 within 2.6 s |

**Limits:** the goal is saved within 3 seconds, 9 times in 10. This meets it with little to spare, and step 1.2 adds a session check to every request. Measure again there. Saves wait their turn at about one a second, so the shopping list (1.4) should send waiting ticks together in one request. The calls came from Google's servers, so a phone may be slower.

## 2026-12-22: Step 1.2, how sessions work

- **A second, narrow way to save.** Only an Admin may change `People` and `Sessions`, but someone signing in for the first time has no role yet. `applySessionWrite` lets a person change only their own sessions, and fill in their own `Google_Sub` once. Rejected: treating sign-in as an Admin, because one mistake there could change anyone's role.
- **Each Google token makes one session.** A fingerprint of the token is saved as the `Request_ID`, so the log itself blocks a second use. If the reply to a sign-in is lost, the person taps the Google button again and the unused session expires.
- **One sign-in limit for the whole family.** Apps Script does not reveal the caller's address, so a limit per person is not possible.
- **No remembering sessions between requests.** It would be faster, but a lost phone would keep working for a while after being signed out.

**Still to measure:** how much time the session check adds. The first real sign-in is in step 1.3, so measure it there against the goal of 3 seconds.
