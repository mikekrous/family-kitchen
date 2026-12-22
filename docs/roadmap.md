# Roadmap

Work top to bottom. Tick a step only when its "done when" is true. `/next-step` picks up the first open one.

## Already in place

- [x] Allergen guard with tests
- [x] Sheet structure, and `setupSheet` to create it
- [x] Tool list with permissions
- [x] Build, deploy and rollback scripts, privacy scan, automatic checks

## Phase 0: test the risky parts

Small throwaway experiments. Any of these could change the design, so they come first. Write each result in `docs/decisions.md`.

- [x] **0.1 Round trip.** Deploy the test copy and call it from a page on GitHub Pages. *Done when* the page shows the health reply, and the time for 20 calls is recorded.
- [x] **0.2 Android sign-in.** One page with the Google button, added to an Android home screen. *Done when* sign-in works from the installed icon and still works after closing the app and restarting the phone.
- [ ] **0.3 iPhone sign-in.** Same page, added to an iPhone home screen. Can be done remotely by phone call. *Done when* sign-in works from the installed icon and still works after closing the app and restarting the phone, or the pairing-code fallback is chosen. *Postponed by the maintainer on 2026-12-22 until an iPhone is available. Later steps may go ahead, but 1.3 cannot be ticked before this.*
- [ ] **0.4 Gemini.** One structured call and one real receipt photo from Apps Script. *Done when* time and cost are recorded, and we know whether the prepaid balance can be read by code.

## Phase 1: useful in the first week

- [ ] **1.1 Sheet layer.** Read and write by header and ID, lock, log, `Request_ID`. *Done when* a repeated request changes nothing, and two writes at once both survive.
- [ ] **1.2 Sessions and roles.** *Done when* tests show that expired, revoked and wrong-role requests are refused, repeated failed sign-ins are limited, and the Phase 0 sign-in test (page and server code) is gone.
- [ ] **1.3 App shell.** Install, sign-in, Home, and the loading, empty, no-signal and error states. *Done when* it installs on both phones.
- [ ] **1.4 Shopping list.** *Done when* two phones stay in step, and ticks made in airplane mode arrive later without duplicates.
- [ ] **1.5 Leftovers.** Freshness, freezer clock, "Use today", guard labels. *Done when* tests cover freezer moves and the clock change, and an unlinked leftover shows as unchecked.
- [ ] **1.6 Pantry and quick buttons.** *Done when* "We're out of…" and "We finished…" work with Gemini switched off.
- [ ] **1.7 Allergy emergency screen.** *Done when* it opens in airplane mode and the family has checked the wording against the doctor's action plan.
- [ ] **1.8 Morning digest.** *Done when* the second Admin has received it for three days and said what to change.
- [ ] **1.9 Backups and alerts.** *Done when* one backup has been restored to the test copy, and a forced error sends an email.
- [ ] **1.10 Undo.** *Done when* every Phase 1 change can be undone.

**Pause here for two weeks of real use.** Fix what annoys people before going on.

## Phase 2: intelligence

- [ ] **2.1 Gemini wrapper.** Retries, fallback, daily limit, token log. *Done when* a simulated outage leaves the buttons working.
- [ ] **2.2 Phrase test.** Run `tests/evals/phrases.json` against the live model. *Done when* 28 of 30 pass and every safety phrase passes.
- [ ] **2.3 Chat.** Tools, last 8 turns, ask-first, `checkText` on every reply. *Done when* `safety-reviewer` finds no open route.
- [ ] **2.4 Meals.** *Done when* AI-filled ingredients stay unchecked until a tap, and editing them unchecks them again.
- [ ] **2.5 Dinner ideas.** Leftovers first, calendar aware. *Done when* 50 suggestions with the test allergen in play produce none that contain it.
- [ ] **2.6 Receipts.** *Done when* ten real receipts average 80% matched, and nothing saves before confirmation.
- [ ] **2.7 Admin screen.** *Done when* the second Admin adds a person and approves an edit without help.

## Phase 3: hooks

- [ ] **3.1 Email receipts.** Start with the store used most. Needs Gmail read permission, so decide first whether a label or forwarding address is enough.
- [ ] **3.2 Grocery spend view.**
- [ ] **3.3 Optional read-only Gemini Skill.** Only if someone asks for it.
