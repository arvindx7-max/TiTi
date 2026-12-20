# Review prompts for Gemini

Attach plain-text files (`.txt` ending), never links. Each file may contain only what is already public in this repo.

## Change file: `titi-{version}-changes.diff.txt`
Header with version, branch, changed files (one line each); then `git diff --unified=40 main...{branch}`. Leave out binaries (`img/`, `icons/`) and say so in the header.

## Source file: `titi-{version}-source.txt`
Every source file in full, each starting with `===== FILE: {path} =====`. Leave out images and icons (list them in the header).

## Change review (default prompt)
```
You are reviewing a change to a personal grocery planning web app (a Home Screen web app for phone and laptop).
The attached file {file name} holds the change for version {version}: a short header, then a diff of every
changed file with 40 lines of surrounding code. Lines starting with + are new, lines starting with - are removed.

SCOPE
Review ONLY these changes. Use the surrounding lines only as context to understand them.
{list of changed files, each with one line on what changed}

STEP 1 - PRIVACY (always first)
The code is public. Check the changed lines for anything personal: real names, relationships,
addresses, contact details, account numbers or IBANs, real amounts or dates of personal events, health data,
shops or services that point to one person, keys, tokens, passwords, local file paths.
Allowed: the mock data in the "Mock data ledger" of CLAUDE.md.
Never repeat a suspected value; give only the file, line and category.

STEP 2 - CODE
In this order: bugs and logic errors; risk of losing or wrongly converting stored data; security of
stored data; behaviour at 390 x 844 and 1470 px wide, in light and dark mode; readability.
Ignore pure style preferences. If something you need is not in the file, say so instead of guessing.

OUTPUT - exactly this format, nothing before or after:
PRIVACY: PASS   (or)   PRIVACY: FAIL
Privacy findings:
- {file}, line {n}: {category}   (or "None")
Findings:
1. [high|medium|low] {file}, line {n}: {problem}. Fix: {suggested fix}
2. ...
Ideas (optional, at most 3):
I1. {idea}
```

## Security review
Attach the source file. Do not give Gemini Claude's own findings.
```
You are a security reviewer. The attached file {file name} holds every source file of a personal
grocery planning web app, version {version}, each starting with "===== FILE: {path} =====".
The app has no server of its own: it is a static Home Screen web app published with GitHub Pages and keeps
data in the browser on the device.

Act like an attacker. Look for ways to read, change or destroy the owner's data, or to run foreign code in the app:
1. Script injection: user-typed names and notes, URL parameters and every input that reaches the page
   (innerHTML, insertAdjacentHTML, document.write, eval, new Function, setTimeout with text, href/src from data).
2. Content Security Policy and other protections that can be set in the page; what an injected script could send away.
3. Data on the device: localStorage, caches, the service worker (what it caches, how updates work).
4. Third-party code: libraries loaded from other sites, pinned versions, integrity checks.
5. Malformed or huge stored data: crashes, freezes, silently wrong data, prototype pollution from JSON.
6. Anything else an attacker could use. Never repeat a secret or personal value; give file and line only.
If something you need is not in the file, say so instead of guessing.

OUTPUT - exactly this format, nothing before or after:
Findings (most serious first, at most 15):
1. [critical|high|medium|low] {file}, line {n}: {weakness}. Attack: {how it would be used}. Fix: {suggested fix}
2. ...
Checked and found no issue:
- {area}: {one line}
```
