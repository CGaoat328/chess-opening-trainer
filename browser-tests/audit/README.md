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

- `npm run audit:all` builds once and runs every registered objective. The current registry contains Objective 01.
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
