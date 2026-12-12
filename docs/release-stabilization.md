# Release stabilization — phases 46–47

## Browser acceptance
PR #12's completed run 48949421976 passed 11 of 16 cases. Failures: desktop branching, desktop local play persistence, desktop offline move input, mobile analysis width (11px), and mobile WebKit offline navigation. Phase 46 keeps these cases enabled, moves the mouse before pressing, checks selection, diagnoses overflow, tightens board/control sizing and reconstructs cached navigation responses. These are candidate fixes, not verified resolutions. Run the entire browser suite and retain failure traces. Desktop click, touch and offline navigation must work before merge; add dedicated drag and real iPhone checks next.

## Dependency security
Run 48950875169 on commit 04c9aa4 reported 10 affected locked packages (6 high, 3 moderate, 1 low), zero runtime-only findings. The compatible lockfile candidate from artifact 16606372648 reduced this to 3 (1 high, 2 low) and passed npm ci, unit tests, Svelte/TypeScript checks and production build. Remaining packages: @sveltejs/kit, @sveltejs/adapter-static and cookie. The audit proposes major upgrades; do not force them into the existing branch. Static hosting reduces exposure to server-only issues but is not proof of immunity.

The candidate has NOT been applied to the repository. Artifact:
https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48950875169/artifacts/16606372648

To apply, review the candidate dependency.patch against the current lockfile, apply on a dedicated branch, run npm ci, npm test, npm run check, npm run build, browser tests and audit. Check Windows and macOS installations in addition to the Linux candidate build. A separate migration PR is needed for remaining major-version findings.

The audit reporting script now rejects malformed counts and fails for high/critical runtime findings. Development findings remain visible rather than being treated as a clean report. The candidate job also summarizes its own audit results.

## Release gates
- Latest full browser suite passes on both projects.
- Reviewed dependency lockfile update with repeatable install and audit; no unresolved high/critical runtime findings.
- iPhone Safari/PWA installation, offline reload and actual touch interaction verified.
- Merge and validate PR #12, retarget PR #13 to main, review and merge only after checks pass.
- Production smoke test after deployment.
