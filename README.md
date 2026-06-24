# Skore score sentence

A Tampermonkey userscript that appends a per-skill score sentence to each pupil's
Vakcommentaar in the Smartschool Skore gradebook.

## Install
1. Install Tampermonkey.
2. Run `npm run build`.
3. Open `dist/skore-score-sentence.user.js` and install it in Tampermonkey.

## Use
1. Open the gradebook for a class, with the period whose scores you want.
2. Navigate to the report you want to write into (the script targets the report currently open in the gradebook).
3. Click **Scores → Vakcommentaar** (bottom-right).
4. Review each pupil and choose Toepassen / Overslaan / Stoppen.

## Develop
- `npm test` runs the unit tests (pure logic).
- `npm run build` regenerates the userscript from `src/`.
