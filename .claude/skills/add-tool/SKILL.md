---
name: add-tool
description: Add or change an agent tool or server action. Use when adding something the assistant or a button can do, such as a new kind of update or lookup.
argument-hint: "[what it should do]"
---
# Add or change a tool

Wanted: $ARGUMENTS

1. Check `docs/tools.md` first. Extending an existing tool usually beats adding one.
2. Decide who may use it, and whether the AI may call it or only a tap can. Deletes, approvals, settings and saves after a confirmation screen are `UI_ONLY`.
3. Add it to `server/src/tools.ts` and `docs/tools.md` together. A test checks they match.
4. Validate every argument on the server. Treat what Gemini sends as untrusted.
5. Follow the write rules in `CLAUDE.md`. Make sure `undoLast` can reverse it, and test that.
6. If it returns food or text, send it through the allergen guard and test that.
7. Add at least three phrases to `tests/evals/phrases.json`, including one that should not trigger it.
8. Run `npm run check`.
