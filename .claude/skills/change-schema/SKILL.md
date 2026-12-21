---
name: change-schema
description: Change the Google Sheet's tabs or columns. Use for any new column, new tab, rename or removal in the family database.
argument-hint: "[the change]"
---
# Change the Sheet's structure

Wanted: $ARGUMENTS

Rolling back code does not roll back the Sheet, so the previous release must keep working with the new structure.

1. Only add. To rename, add the new column, copy the data across, and stop using the old one in a later release.
2. Edit `server/src/sheet/schema.ts`, raise `SCHEMA_VERSION`, and update `docs/schema.md`. A test checks they match.
3. If existing rows need values, write a migration that can be run twice without harm, and test it.
4. Run `npm run check`, then `npm run deploy:dev`. Ask the maintainer to run `setupSheet` on the test Sheet and confirm.
5. For the family's Sheet: take a backup first, then `setupSheet`, then `/release`.
