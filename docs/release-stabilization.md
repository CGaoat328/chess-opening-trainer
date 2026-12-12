# Release stabilization — phases 46–47

## Browser acceptance
PR #12's completed run 48949421976 passed 11 of 16 cases. Failures: desktop branching, desktop local play persistence, desktop offline move input, mobile analysis width (11px), and mobile WebKit offline navigation. Phase 46 keeps these cases enabled, moves the mouse before pressing, checks selection, diagnoses overflow, tightens board/control sizing and reconstructs cached navigation responses. These are candidate fixes, not verified resolutions. Run the entire browser suite and retain failure traces. Desktop click, touch and offline navigation must work before merge; add dedicated drag and real iPhone checks next.

## Dependency security
Run 48950875169 on commit 04c9aa4 reported 10 affected locked packages (6 high, 3 moderate, 1 low), zero runtime-only findings. The compatible lockfile candidate from artifact 16606372648 reduced this to 3 (1 high, 2 low) and passed npm ci, unit tests, Svelte/TypeScript checks and production build. Remaining packages: @sveltejs/kit, @sveltejs/adapter-static and cookie. The audit proposes major upgrades; do not force them into the existing branch. Static hosting reduces exposure to server-only issues but is not proof of immunity.

The exact candidate was applied in commit bb5695b50ca62b9edd39c304fb672facd89091e2. Git blob 041218cae769b8f512617986e74a254852fe1186 matches the downloaded CI artifact byte-for-byte. package.json is unchanged. Fresh CI and cross-platform installation checks are required. Artifact:
https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48950875169/artifacts/16606372648

After application, run npm ci, npm test, npm run check, npm run build, browser tests and audit. Check Windows and macOS installations in addition to the Linux candidate build. A separate migration PR is needed for remaining major-version findings.

The audit reporting script now rejects malformed counts and fails for high/critical runtime findings. Development findings remain visible rather than being treated as a clean report. The candidate job also summarizes its own audit results.

## Release gates
- Latest full browser suite passes on both projects.
- Reviewed dependency lockfile update with repeatable install and audit; no unresolved high/critical runtime findings.
- iPhone Safari/PWA installation, offline reload and actual touch interaction verified.
- Merge and validate PR #12, retarget PR #13 to main, review and merge only after checks pass.
- Production smoke test after deployment.

## Phases 48–49
Run 48951485060 on commit 6863f15 (before these changes) completed with 11 passes and 9 failures. Two new dashboard scenarios failed on exact accessible-name selectors in both browsers. The platform and activity selects now have explicit accessible names. The overflow diagnostics identified Chessground file coordinates extending beyond the viewport; reset their transform and margin. Desktop mouse tests now scroll target squares into view, and a dedicated desktop drag test was added. WebKit offline reload still failed even after cached navigation normalization. This is unresolved; do not disable the test or declare offline Safari verified.
 
Settings now explains home-screen installation, initial download and local storage limits. The Pages deployment workflow now requires type checks and a high/critical runtime audit before deploy. PR #13 remains draft and stacked on #12. No deployment or merge was performed.
 
### Physical iPhone acceptance (not yet executed)
- Open Safari, install to Home Screen and launch online. Wait for offline files ready.
- Tap and drag legal chess moves, change board orientation and draw annotations where supported; verify no page scrolling during touch moves.
- Record a local chess game and a checkers game; reopen and verify the exact saved positions.
- Enable airplane mode, close and relaunch from Home Screen, navigate to Analysis, Local Play and dashboard; play a legal move, save it and reload. Reconnect and verify retention.
- Confirm imports and public opening stats fail gracefully without network access; test backup export and restore without replacing real data.
- Repeat with a newer build installed over the prior version. Check that old data survives.

## Phase 59 — mobile stabilization
Pre-phase run 48954426998: 27 passed, 2 failed, 1 desktop-only skip. Both failures on mobile WebKit: file coordinate overflow (11px), and offline reload internal error. Scoped coordinate styles now use a stronger selector, eight bounded grid columns and explicit insets rather than hiding document overflow. This needs fresh visual/browser verification.
Playwright issue https://github.com/microsoft/playwright/issues/42775 documents WebKit offline emulation rejecting service-worker navigation even with a literal response. The existing setOffline test is retained on Chromium and explicitly skipped on WebKit with that reason. New cross-browser origin-loss test uses a localhost test-only reverse proxy that closes upstream request sockets on demand and disables HTTP cache on responses. It verifies an independent uncached request fails, cached app reloads, local move is saved and another reload retains it. This tests server-origin outage, not physical airplane mode; navigator.onLine may stay true. Physical iPhone home-screen cold start and airplane-mode testing remain mandatory. Do not count the skipped WebKit emulation test as a pass or assert Safari offline support before the new test and device checks.
