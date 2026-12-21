# Family Kitchen

A small phone app for one household: what's in the pantry, which leftovers to eat first, a shared shopping list, and dinner ideas that respect everyone's dietary rules.

**Status:** planning is done and the foundations are in place (allergen guard, Sheet structure, build, checks). The app itself starts at step 0.1 in [docs/roadmap.md](docs/roadmap.md).

## Start here

1. Install [Node.js](https://nodejs.org) 22 or later, [Git](https://git-scm.com) and [VS Code](https://code.visualstudio.com).
2. Open this folder in VS Code and accept the suggested extensions, which include Claude Code.
3. In the VS Code terminal, run:
   ```
   git init -b main
   npm install
   npm run setup
   npm run check
   ```
   `npm install` reports some known vulnerabilities inside Google's deploy tool, `clasp`. It runs only on your computer and is never part of the app. Do not run `npm audit fix --force`; it swaps in an old, incompatible version.
4. Add your family's names to `private/leak-terms.txt`, so they can never be published by accident.
5. Open Claude Code and type `/next-step`.

## Useful commands in Claude Code

| Type | To |
| --- | --- |
| `/next-step` | Build the next item on the roadmap |
| `/add-tool` | Teach the assistant or a button something new |
| `/change-schema` | Change the Google Sheet's structure |
| `/release` | Send the current version to the family |
| `/monthly-check` | Do the monthly upkeep |

## What's where

| Folder | Contents |
| --- | --- |
| `docs/` | The plan: goals, design, safety, roadmap, setup |
| `server/` | Code that runs in Google Apps Script |
| `web/` | The phone app |
| `tests/` | Automatic checks and the 30 family phrases |
| `private/` | Real family details, never published |
| `.claude/` | Instructions, commands and reviewers for Claude Code |
