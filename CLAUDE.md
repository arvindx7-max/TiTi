# TiTi – working notes for Claude

TiTi is a grocery planning web app (Plan, Shop, Meals, History) for a phone Home Screen. Static files, no server of our own. Data stays in the browser on the device; from v2 it can optionally be kept in step with another phone through a free Firestore project, locked (AES-GCM) on the phone first. Published with GitHub Pages from `main`.

## SECURITY AND PRIVACY MANDATE
This repository is strictly PUBLIC. Under no circumstances may any sensitive, personal, or proprietary information be committed to this codebase.

### 1. Zero-Tolerance Data Policy
Do NOT generate, suggest, or include any of the following in source code, comments, commit messages, or documentation:
* Real names, relationships, addresses, or contact information.
* Personal health data, cycle and nutrition metrics, or specific dates.
* API keys, access tokens, passwords, or cryptographic secrets.
* Real internal network IP addresses or specific local file paths from my machine.

### 2. Mock Data Requirement
All tests, UI visual prototypes, state-machine edge case validations, and database seeds MUST use explicitly fabricated dummy data (e.g., `user_test_123`, `example@domain.com`, `dummy_metric_A`).

### 3. The "Hard Stop" Rule
If a required feature, database schema, or local encryption implementation seems to necessitate hardcoding user-specific logic or personal data, DO NOT write the code. Stop the process and explicitly ask me for clarification on how to abstract it securely.

### 4. Reviewer Checklist (For Gemini)
When executing `@gemini-cli /review`, Gemini must prioritize verifying compliance with this privacy mandate before assessing code quality. If any potential leak of personal data, real-world metrics, or secrets is detected in the pull request diff, Gemini must immediately fail the review and flag the exact line.

Never paste real data: Never put real statement content, exports, logs or personal details into GitHub (code, commits, branches, pull requests) or the Gemini app. Screenshots with real values only in private Claude chats, to understand a bug; their values are never copied into code or tests. Tests and examples use only the mock data ledger below.

## Agreed reading
- "Specific dates" means personal dates. Neutral dates such as a release version are fine.
- Public browser IDs are allowed; secrets never. The only ones are the sync project id and its browser key in `js/sync-config.js` (the key is limited to the app's web address and the Firestore API in the Google Cloud console). No service account, admin key or pairing code is ever written to the repo, a test, a commit or a review file.
- Personal data lives only on the user's devices. The built-in catalogue is neutral (generic grocery items, German search words). Anything specific to one household is added by the user inside the app and stored only in the browser.
- Never repeat a suspected personal value in a chat message, commit, pull request or review text; give file and line only.

## Mock data ledger (the only values tests may use)
- Items: `Test Item Alpha`, `Test Item Beta`, `Test Item Gamma`, `Test Extra Item`
- Sections: `Test Section Beta`, `Test Section Alpha`
- Shop name: `Test Shop One`; invented bill text built only from these names plus invented prices (for example `1,29`), words such as `testalpha`, `SUMME` and `PFAND`; backup passphrase `test-passphrase-only`
- Notes: `test note`
- Dates in tests: the browser's current date (nothing hardcoded)

## Layout
- `index.html`, `css/app.css`, `js/data.js` (built-in catalogue with German names, meals, unit rules, picture words), `js/bill.js` (reads bill text, matches till names to items), `js/scan.js` (in-app camera scanner), `js/upload.js` (reads a bill PDF or picture), `ocr/` (bundled Tesseract.js reader, Apache-2.0, see `ocr/NOTICE.txt`), `pdf/` (bundled PDF.js, Apache-2.0, see `pdf/NOTICE.txt`), `js/app.js` (all behaviour), `js/sync.js` + `js/sync-config.js` (v2 sync: locked records, Firestore over fetch, 5 s polling), `docs/firestore.rules` (database rules, no secret), `sw.js` (offline cache; `VERSION` is bumped every release), `manifest.webmanifest`
- `img/` 256 px WebP illustrations, `icons/` app icon and logo mark
- `tests/` node:test + Playwright (`BROWSERS=chromium,webkit npm test`); locally set `CHROME_PATH` (and `PLAYWRIGHT_PATH` / `PDFLIB_PATH` if the packages are not installed in the repo)

## Design rules that tests protect
- Every section and item always has a picture (chosen, name match in English and German, section picture, generic). Emoji only if a picture file fails to load.
- Add and edit use the same pattern: `+` and pencil at top right; delete needs a second tap and says what will be deleted.
- Sync: the security policy (CSP) allows exactly one outside address, `https://firestore.googleapis.com`; sync tests use a fake server and mock data only, never the real project.
- Four-tab bar everywhere; touch targets at least 44 px; text fits at 390 px; light and dark mode.

## Workflow
1. Report or request, then explain and log it (the change log is private and is not in this repo).
2. Build only on "build"; test at 390 x 844 and 1470 px, light and dark; run the full suite.
3. Privacy halt: list changed files, privacy check, "No personal data in this change"; wait for the owner's "push".
4. Push a branch named after the version (never `main`) and open a draft pull request.
5. Gemini review uses attached text files, see `docs/review-prompts.md`.
6. The versioned zip (without `config.js`) goes to the owner in chat as a backup only, never into the repo.

## Short public texts
- Commit message: `v1: <item numbers>`, optionally a neutral one-line summary.
- Pull request: title like the commit; description lists version, item numbers, "Tests: <counts>", "No personal data in this change".
- Branch names: the version only.
