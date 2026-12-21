---
name: monthly-check
description: Walk through the monthly maintenance for the family kitchen app.
disable-model-invocation: true
---
# Monthly check

Go through "Once a month" in `docs/operations.md` one item at a time.

- Look up the current Gemini deprecations and pricing pages. Compare them with the model IDs the maintainer reads from Settings, and flag any retirement date within 90 days.
- Run `npm outdated` and `npm audit`. Suggest only updates worth making.
- Run `npm run check`.
- Finish with a short list: fine, needs doing now, can wait.
