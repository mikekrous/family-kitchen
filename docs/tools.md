# Agent tools

`server/src/tools.ts` is the source of truth for names and permissions, and a test keeps this page in step. The signed-in person always comes from the session, never from Gemini.

"AI" means the assistant may request it. "Tap only" means the server refuses it unless a person pressed something.

| Tool | Who | AI or tap | Notes |
| --- | --- | --- | --- |
| getKitchenState | All | AI | Reads leftovers, pantry, list and meals, so "do we have milk?" gets a real answer |
| updateLeftovers | All | AI | Exact or relative amounts; also freezer moves and "finished" |
| updatePantryItem | All | AI | Adds to the list when below `Min_Threshold` |
| manageShoppingList | All | AI | Add, tick, untick, remove, clear ticked. Clearing asks first. |
| parseReceipt | All | Tap only | Returns proposed matches; saves nothing |
| commitReceipt | All | Tap only | Saves after a person confirms; learns aliases |
| manageMeals | All | AI | AI-filled ingredients are unverified. Delete asks first. Only a tap can confirm ingredients. |
| suggestMeals | All | AI | Uses people, meals, leftovers, pantry and calendar; output passes the guard |
| manageDietaryProfile | All | AI | Admins write; others create a request, or set "tonight only" |
| reviewPendingEdit | Admin | Tap only | Approve or reject |
| updateSetting | Admin | Tap only | Values are checked, for example a leftover limit of at most 4 days |
| manageAdminTable | Admin | Tap only | People, Allergens, Aliases, House Rules and Sessions |
| undoLast | All | AI | Own changes; Admins can undo anyone's |

## Asking first

"Asks first" means the server saves the proposed change and returns a short summary with Yes and No. Yes applies exactly what was shown. Gemini cannot answer for the person.

## Undo

Undo restores the logged "before" values if the row has not changed since. If it has, it says who changed it and asks. An undo is logged like any other change. Signing in, renewing and signing out are in the log too, but are never undone.
