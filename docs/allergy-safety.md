# Allergy safety

One household member has a severe allergy and an epinephrine auto-injector. This is the one part of the app where being wrong could be dangerous. The guard is in `server/src/safety/allergenGuard.ts`.

The real allergen is not named here because this repo is public. Examples use a made-up kiwi allergy.

## What it decides

| Result | When | What people see |
| --- | --- | --- |
| `BLOCKED` | The name or any ingredient contains a watch term | Not suggested. On receipts, lists and leftovers: "Contains kiwi" with an icon and text. |
| `UNVERIFIED` | No ingredients on file, or no person confirmed them, or an allergen has no word list | "Ingredients not checked. Read the label." |
| `NO_MATCH` | A confirmed ingredient list with no watch terms | "No kiwi found in the listed ingredients" |

Nothing is ever called safe. The app checks words on a list. It cannot see cross-contact, a changed recipe or a mistyped ingredient.

## When unsure, be careful

- **Everyone counts as present.** A severe allergen applies to every meal unless a person marks that family member "not eating this one". The calendar can add someone to a meal but never remove them.
- **AI-filled ingredients do not count** until a person confirms them.
- **Any ingredient edit** clears the confirmation.
- **No word list** for an allergen means nothing passes for it.
- **If the guard fails**, nothing is shown.
- **False alarms are fine.** Matching ignores capitals, accents, punctuation and plurals, and looks inside longer words, so "egg" also flags "eggplant".

## Every route goes through it

| Route | Check |
| --- | --- |
| Meal suggestions | `checkMeal`, after Gemini and before replying |
| Leftovers, the "Use today" banner and the digest | `checkMeal` through `Meal_ID`; no linked meal means unverified |
| Chat replies | `checkText` on the whole reply. A match is replaced with a fixed warning, so a suggested dish or swap cannot slip through as ordinary text. |
| Receipt lines, shopping list, pantry | `checkText`, shown as a warning |
| House Rules | Can never turn the guard off |

## If someone is having a reaction

The Home screen has an **Allergy emergency** button that works with no signal and no AI. Chat messages that mention a reaction, trouble breathing, swelling or the auto-injector open the same screen before Gemini is called.

It shows fixed text and a call button: use the epinephrine auto-injector now if a severe reaction is suspected, call 911, and follow the family's allergy action plan. The family checks the wording against the action plan from their doctor before release. AI never writes or edits this screen.

## Questions for the allergist

1. Which related foods, if any, belong on the watch list?
2. Are traces or shared equipment a concern, such as "may contain" labels?
3. Can we have a written allergy action plan to match the emergency screen to?

## Not covered by the guard

Intolerances, eczema triggers and dislikes are preferences. They rank and label suggestions, with an easy swap offered. They never weaken a severe-allergen result.
