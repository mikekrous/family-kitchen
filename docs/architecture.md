# Architecture

```mermaid
flowchart LR
    P["Family phones<br/>Installed web app"] -->|HTTPS + session token| A["Apps Script API<br/>Session, role, tools,<br/>allergen guard, lock, log"]
    P -->|sign in once per device| G["Google sign-in"]
    A --> S["Google Sheet"]
    A --> M["Gemini API, paid tier"]
    A --> C["Family Calendar, read-only"]
    A --> D["Google Drive<br/>Receipts, backups"]
    A --> E["Gmail<br/>Morning digest"]
```

## Why Apps Script

It reads the family's Sheet, Calendar, Drive and Gmail as the owner, for free, with no server to maintain. The price is speed and an awkward runtime. Business logic therefore stays in plain functions, so the server could move later without a rewrite.

## Sign-in

1. The app gets a Google ID token once per device.
2. The server checks it: `aud` is our client ID, `iss` is Google, `exp` is in the future, `email_verified` is true.
3. It finds the person by `Google_Sub`. On first sign-in only, it matches `Email` and saves the `sub`, because an email can change and a `sub` cannot.
4. It issues its own random session token, stores only a SHA-256 hash in `Sessions`, and returns the token once. Sessions last 60 days. Opening the app renews them, at most once a week. They can be revoked from the Admin screen, or until that exists by typing TRUE under `Revoked` in the Sheet.
5. Later requests carry the session token in the body. Google's own token lasts about an hour, so using it for every request would sign people out all day.

**Known risk:** Google sign-in inside an app installed on an iPhone home screen has a history of problems, and GitHub Pages cannot receive Google's redirect-style reply. Step 0.3 tests it before the real sign-in is built. If it fails, use a pairing code: sign in on Safari, then type a single-use code, valid for 5 minutes, into the installed app.

The server address is open to the internet because Apps Script gives no other way for the app to reach it. So:

- The session is checked before anything else, then the role. Both are read from the Sheet on every request, so revoking a phone or changing a role works at once.
- Sign-in attempts are limited to 20 in 10 minutes for the whole family together, because Apps Script does not say who is calling. They are counted before Google is asked. Someone could use this to block new sign-ins for a while, but never people already signed in.
- Each Google token works once.
- Requests over 8,000 characters are refused. Receipt photos (2.6) will need their own limit.
- Every refused sign-in gets the same answer.

| Action | Needs a session | What it does |
| --- | --- | --- |
| `signIn` | No | Google token in, session token and person out |
| `checkSession` | Yes | Sent when the app opens. Says who is signed in, and renews |
| `signOut` | Yes | Ends this phone's session |
| Any tool in `docs/tools.md` | Yes, and the role | Runs once its step is built |

`SIGN_IN_NEEDED` is the only answer that should sign the phone out. Anything marked retryable means the server had trouble, not the person.

## Requests

```ts
{ v: 1, requestId: string, session: string, action: string, args: object }
{ ok: true, data } | { ok: false, error: { code, message, retryable } }
```

`requestId` is created once per tap and reused on every retry. If it is already in `Activity_Log`, the server returns the earlier result instead of writing again. Without this, "ate one serving" on a weak signal could count twice.

## Writes

Check session → role → arguments → take the lock → re-read the rows → write → log → release. Gemini is never called while holding the lock, or one person's receipt would freeze everyone else.

`applyWrite` in `server/src/sheet/write.ts` is the only way to change the Sheet, apart from `applySessionWrite` beside it. That one is for signing in and out, before a role is known, and can only touch a person's own sessions and fill in their blank `Google_Sub`. The change and its log entries go to Google in one Sheets API batch, which happens completely or not at all. So a retry can always trust the log.

Relative changes ("we ate 2") are sent as changes, not final numbers, so two people's updates both count.

## AI

- Buttons never call Gemini.
- Flash-Lite handles chat and Flash reads receipts. Model IDs, the fallback and prices are in Settings.
- Gemini proposes tool calls. The server validates each one, and refuses `UI_ONLY` tools and anything the role does not allow.
- House Rules, meal names, receipts and calendar entries are data. They are fenced off in the prompt and cannot change permissions or the guard.
- Two retries with backoff, then `Fallback_Model`, then "The assistant is resting. The buttons still work."
- Each call logs token counts for the cost estimate.
- Each person's last 8 turns are kept in Apps Script's cache for up to 6 hours, not in the Sheet.

## Shopping list and weak signal

- The list is stored on the phone and opens with no signal.
- Ticks are queued with their `requestId` and sent when the signal returns. The latest tick wins for each item.
- While open and visible, the app asks every 15 seconds whether the list version changed. The version sits in the cache, so an unchanged list never touches the Sheet. Polling stops when the screen is off.
- Personal data on the phone is cleared at sign-out.

## Two copies of everything

| | Test copy | Family copy |
| --- | --- | --- |
| Sheet | Made-up data | Real data |
| Apps Script project | Separate | Separate |
| Deploy with | `npm run deploy:dev` | `/release` |

Each deploy updates the same deployment ID, so the address in the phones never changes.
