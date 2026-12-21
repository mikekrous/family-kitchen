---
paths:
  - "server/src/safety/**"
  - "tests/safety/**"
  - "server/src/**/*meal*"
  - "server/src/**/*leftover*"
  - "server/src/**/*receipt*"
  - "server/src/**/*gemini*"
  - "server/src/**/*digest*"
---
# Allergy safety

- Read `docs/allergy-safety.md` before changing anything here.
- The guard stays free of Google and Gemini calls, so it can be tested completely.
- Three results only: `BLOCKED`, `UNVERIFIED`, `NO_MATCH`. Do not add a "safe" result.
- A person counts as present unless a human marked them absent. A calendar guess never counts as absent.
- AI-filled ingredients set `Ingredients_Verified` to FALSE. Any ingredient edit resets it to FALSE.
- If the guard throws or its data cannot be read, show nothing and say so. Never fall back to unchecked content.
- Every new path that shows food needs a test proving it goes through the guard.
