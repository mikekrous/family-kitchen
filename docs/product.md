# Product

## Purpose

A household food manager in plain language: pantry staples, leftovers, dietary rules, receipt photos, a shared shopping list and calendar awareness.

## People

| Group | Count | Notes |
| --- | --- | --- |
| Core members | 4 | Two are Admins |
| Regular visitors | 3 | One uses an iPhone. One is a small child with a profile and no login. |

The person whose adoption matters most is the second Admin. She starts with the morning email, which needs no app, then one-tap buttons.

## Goals

| Goal | How we meet it | How we know |
| --- | --- | --- |
| Quick daily use | Buttons first, chat second | A common action takes 3 taps or fewer |
| The household adopts it | Digest first, then buttons, then receipt import | Second Admin uses it 3 or more days a week by week 6 |
| Allergy safety | Guard in code, on every route | Zero unguarded routes; all safety tests pass |
| Privacy | Paid Gemini tier; Sheet shared only with Admins | Privacy scan passes on every commit |
| Low cost | Flash-Lite for chat, Flash for receipts, no AI on buttons | Under $8 a month |
| Runs without the maintainer | Admin screen, alerts, fallback model | About one maintenance session a month |
| Speed | Instant on screen, saved in the background | Tap to visible change under 0.2 s; saved within 3 s, 9 times in 10 |
| Understands the family | 30-phrase test, confirmation, undo | 28 of 30 phrases pass, safety phrases all pass |

If adoption is below target at week 6, stop adding features and fix the reason.

## Roles

| Role | Can | Cannot |
| --- | --- | --- |
| ADMIN | Everything | |
| MEMBER | Log meals and leftovers, receipts, shopping list, suggestions, add Meals | Change dietary rules or Settings (can suggest) |
| VISITOR | Same as MEMBER during a visit | Same as MEMBER |
| PROFILE_ONLY | Nothing; no login | Use the app |

The app is for adults only. Google's Gemini API terms bar apps directed at, or likely to be used by, under-18s.

A dietary change from a non-Admin becomes a `Pending_Edits` row for an Admin to approve. It never takes effect silently. If someone reports a **new severe allergy**, the guard applies it at once while approval is pending; only removals wait.

## Not doing

Medical advice, calorie or weight tracking, public sign-up, grocery ordering, and access for children.
