# Visual usability review

Run from the repository root with Node 24 and npm. These commands work in PowerShell and Windows Command Prompt too.

```sh
npm ci
npm install --prefix browser-tests --no-package-lock
npm --prefix browser-tests exec -- playwright install chromium webkit
npm run audit:play
node browser-tests/audit/verify.js
```

On Linux hosts missing browser libraries, use `npm --prefix browser-tests exec -- playwright install --with-deps chromium webkit` with package installation privileges. Leave port 4197 free. The runner uses the existing browser-tests Playwright dependency, device presets and a fresh local Vite preview. It blocks service workers and off-origin page requests. No account, sync configuration or deployed site is needed.

- `npm run audit:all` builds once and runs every registered objective. The current registry contains Objectives 01 and 02.
- `npm run audit:gallery` rebuilds the offline viewer from the latest `visual-audit/report.json`. Keep `index.html` beside its numbered screenshot directories. Open it directly, or run `start visual-audit\index.html` on Windows.
- Captures use CSS pixels at default zoom. Desktop Chromium is 1920 × 1080. Touch WebKit uses the iPhone 13 profile with 390 × 844 and 440 × 956 viewports and screens. These simulate sizes on a browser engine. Check physical devices separately.
- The manifest lists the current run. Copy the folder before rerunning to retain earlier evidence. A failed device yields a partial report and a nonzero exit. Review flags alone never fail a run or change the app.
- Notes use browser local storage by file location, SHA, objective, step and action. File URL storage varies by browser. Export before moving files, clearing storage or changing browsers. Keep private exports in the ignored output directory. Verification uses disposable storage.

## Interpreting the evidence

Objective 01 uses the home quick-play link, confirmation, guest computer, White, 800 Attacking, 10+5 and Standard rules. The action count includes explicitly choosing defaults and starting the paused clock. It excludes scrolling and automatic transitions. This measures the customized path, not the shortest possible path. The real bot and clock can vary. Playwright scrolls controls into view as needed. Additional screenshots preserve the initial board offset before scrolling to the top. Viewport and full-page images are sequential, so clocks or moves can advance between them.

The workflow uses preset buttons. Expanded HTML disclosures appear in screenshots. Browser-native pickers and confirmation chrome are outside page screenshots. The exact resignation prompt is checked and recorded with its result.

Flags are review prompts. Check both phone sizes. Page height above two viewports triggers a scrolling flag. Board bounds use a one-pixel tolerance. Expect some board visibility flags while inspecting lower panels. Active-game text matching can miss graphical evaluations or flag unrelated copy. Controls with visible centers are checked for overlap, center obstruction and possible clipping. Closed disclosures and hidden controls are excluded. The 44 CSS pixel guideline applies to both mobile target dimensions. Disabled controls are exempt, option cards use the whole clickable label, and board squares use board width divided by eight. Inline links remain flagged for contextual review. No UI is hidden for capture.

## Add an objective

Create a sibling module exporting an async function and register a stable two-digit id, key, title and run function in registry.js. Each run receives a fresh page at home. Use `capture(description)` for the initial view and automatic transitions. Use `press(description, locator, optionalWait, optionalPosition)` for a click or tap followed by capture. Call `ready()` at the task milestone. Keep step order consistent across devices. Use real interaction states and wait for meaningful UI signals. Run all objectives and verify the gallery before reviewing.


## Objective 02 — local two-player chess

Run from repository root after dependencies and Playwright browsers are installed:

```sh
npm run audit:local
node browser-tests/audit/verify.js visual-audit-02
```

Open `visual-audit-02/index.html`. Objective 02 writes to its own ignored folder, preserving Objective 01 and exported feedback. The gallery has independent split-screen (960 × 1080 Chromium) and regular iPhone toggles. The iPhone Max and full desktop dimensions remain unchanged. Use `node browser-tests/audit/gallery.js visual-audit-02` to regenerate the viewer.

The walkthrough uses synthetic contacts in fresh disposable browser contexts only. It captures guest selection, a saved alias, manual colour assignment (not an invented swap button), timed play, two actual legal moves, automatic saving, reopening a draft, a second game with the same contacts, the original saved position, draw, swapped-colour rematch, resignation and history. Contact management normally opens a new tab; the audit follows the actual link in the same audit tab so the existing capture runner can record it. Actions-to-play here include contact setup and deliberate exploratory actions, not a minimal route. Native picker and confirmation chrome are not screenshots. Missing features are review findings, not simulated functionality. A failed step produces a partial report and nonzero exit. Do not distribute a partial report as a completed review.

The dedicated Objective 02 GitHub Actions workflow is scoped to the audit-02 branch. It publishes a verified offline gallery only when capture and gallery verification succeed; failures publish a clearly named partial diagnostic artifact if one exists. No deployment or account synchronization is performed.

## Objective 03 — English checkers

Run `npm run audit:checkers` and `node browser-tests/audit/verify.js visual-audit-03`. The isolated output directory preserves earlier reviews. The gallery defaults to curated essential screens; all captured steps remain selectable, all notes export, and the last step is remembered. Checkers captures include local play, turn and orientation, undo, draw offer and reload, saved game, mandatory multi-capture, promotion and bot play. The custom positions are synthetic and use English-checkers PDN notation. The review does not certify tournament rules or physical devices. 
