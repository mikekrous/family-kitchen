---
name: next-step
description: Build the next unfinished step on the roadmap. Use when the maintainer says "next step", "keep going", "continue the build" or names a roadmap step.
argument-hint: "[step number, optional]"
---
# Build the next step

Step requested: $ARGUMENTS (if blank, the first unticked step in `docs/roadmap.md`)

1. Read that step, its "done when" line and the docs it names. Phase 0 steps can change the design, so do not skip past an unticked one.
2. If the step needs something only the maintainer can do (an account, a key, a phone in hand), ask for it first, in plain words, one thing at a time.
3. Say in a few lines what you will build and which files change. If it is a real fork in the road, ask.
4. Write the tests, then the code. Stay inside the step.
5. Run `npm run check`.
6. If the step touches food, meals, receipts, AI text or the digest, have the `safety-reviewer` agent review it. If it touches sign-in, roles, sharing or logging, use `privacy-reviewer`. Fix what they find.
7. Tick the step only if "done when" is truly met. If it needs a real phone, list exactly what to tap and what should happen, and leave it unticked until the maintainer confirms.
8. Finish with what works now, how to try it, and the next step.
