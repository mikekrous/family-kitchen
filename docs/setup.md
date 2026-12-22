# Setup

Do these as the roadmap reaches them, not all at once. Step numbers match `docs/roadmap.md`.

**Never paste a key into chat, code or a commit.** Keys go only in Apps Script → Project Settings → Script Properties.

## 1. This computer

Follow "Start here" in the README.

## 2. GitHub

Create a **public** repository, which free GitHub Pages requires. Run `npm run check:private` and read what it says before the first push.

## 3. Two Google Sheets

Create "Family Kitchen DB" and "Family Kitchen DB TEST". Leave both empty; `setupSheet` fills in the tabs. Share the real one only with the second Admin.

## 4. Two Apps Script projects

1. Turn on the Apps Script API at <https://script.google.com/home/usersettings>.
2. Run `npx clasp login`.
3. At <https://script.google.com>, create one project for testing and one for the family.
4. Create `.clasp.dev.json` and `.clasp.prod.json` in this folder, each with that project's Script ID:
   ```json
   { "scriptId": "PASTE_SCRIPT_ID", "rootDir": "dist/server" }
   ```
5. In each project, add the Script Property `SHEET_ID` (the long code in that Sheet's address).
6. Run `npm run build`, then `npx clasp -P .clasp.dev.json push --force`. In the editor, run `setupSheet` once and approve the permissions.
7. In the editor: Deploy → New deployment → Web app → Execute as **Me**, access **Anyone**. Copy the deployment ID.
8. Create `deploy.local.json`:
   ```json
   { "dev": "PASTE_ID", "prod": "PASTE_ID" }
   ```
9. Repeat 6 and 7 for the family project when Phase 1 is ready. From then on, use only `npm run deploy:dev` and `/release`.

## 5. Google sign-in

1. In Google Cloud, create a project and set up the consent screen for External users with only the basic name and email permissions.
2. Leave it in Testing. Google does not require test users when an app only asks for name, email and profile. If someone is blocked anyway, add their address under Audience.
3. Create an OAuth client ID of type Web. Add `https://YOUR-NAME.github.io`, `http://localhost` and `http://localhost:5173` as allowed origins. Leave redirect URIs empty.
4. Add it to both Apps Script projects as `OAUTH_CLIENT_ID`. A client ID is not a secret.

## 6. Gemini

1. In [AI Studio](https://aistudio.google.com), set up billing, prepay the minimum, and turn on auto-reload if offered.
2. Confirm the project shows a paid tier, then create the key there. The paid tier is what keeps prompts out of Google's training.
3. Add it to both Apps Script projects as `GEMINI_API_KEY`.
4. Add a $10 a month budget alert in Google Cloud Billing.

Google One and Google AI Pro do not cover API use.

## 7. Family details

Fill in `private/people.seed.csv` and `private/allergens.seed.csv`, then copy the rows into the real Sheet. The test Sheet gets made-up people.

Ask the allergist the three questions in `docs/allergy-safety.md`.
