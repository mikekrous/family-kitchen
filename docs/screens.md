# Screens and behaviour

Buttons come first and chat second, because the people least likely to type are the ones whose adoption matters most.

## Screens

- **Home:** "Use today" banner, four big buttons (What's for dinner? · We finished… · We're out of… · Scan receipt), then chat. The Allergy emergency button is small but always visible.
- **List:** grouped by store section, one tap to tick, works with no signal.
- **Leftovers:** cards sorted by days left, fridge and freezer.
- **Meals:** browse, add, edit, delete. "Fill in ingredients" uses AI and marks them unchecked until a person confirms.
- **Admin:** People, Allergens, House Rules, Settings, Pending Edits, Aliases, Signed-in devices.

Every screen needs four designed states: loading, empty, no signal and error. The empty state of a new list should show what to do, not a blank page.

## Behaviour

- Fuzzy amounts become exact: "ate about half" of 4 servings leaves 2, and the reply says so.
- Dinner ideas use leftovers first, then what is in the pantry.
- Core members are always considered. Visitors are added when the calendar shows a visit or someone taps their name. Severe allergens apply regardless.
- Dishes that conflict with a preference are left out, with an easy swap offered.
- Receipts: photo → "Matched 11 of 14, fix 3" → save. Fixes teach `Item_Aliases`. Photos are shrunk on the phone first.
- Deletes and bulk changes ask first. "Undo that" reverses the last change.

## Voice

The phone keyboard's own microphone works everywhere, so the chat box simply invites it. A separate mic button appears only on phones where browser speech recognition is proven to work.

## Morning digest

An email that is useful without opening the app: leftovers to use today, what is low, what is on the calendar, a dinner idea. Skipped when there is nothing to say. Each person can turn it off.

Links open the app to the right screen; they never change data by themselves, because mail scanners open links too. Approvals are one tap after that.

Monday adds a health line for Admins: errors, estimated AI spend, who used the app, last good backup.

## First week for each person

Send a personal link, sign in beside them, add to the home screen, and do one real thing together. Then leave them alone for a week and ask what annoyed them.

## Installing

iPhone: Safari → Share → Add to Home Screen. Android: Chrome's install prompt, with long-press shortcuts for the four quick actions. iPhones do not offer those shortcuts.
