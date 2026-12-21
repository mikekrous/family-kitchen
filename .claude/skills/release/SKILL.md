---
name: release
description: Release the current version to the family.
disable-model-invocation: true
---
# Release to the family

Stop at the first problem and explain it in plain words.

1. Confirm the branch is `main` with nothing uncommitted.
2. Run `npm run check`.
3. If AI prompts, tools or models changed since the last release, run the phrase test. Safety phrases must all pass, and at least 28 of 30 overall.
4. If `schema.ts` changed, confirm the backup and `setupSheet` are done on the family's Sheet.
5. Summarise what the family will notice, in two or three plain sentences.
6. Ask for a clear yes, then run `npm run deploy:prod`.
7. Open the health address and confirm the build matches the latest commit. Ask the maintainer to try one button on their phone.
8. If anything is wrong, use `npm run rollback:prod -- <previous version>` first and investigate second.
