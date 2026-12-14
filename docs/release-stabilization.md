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
- Superseded in phase 60: use the combined PR #13 directly against main, not a separate merge of the failing #12 branch. Review and merge only after release gates pass.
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

## Phase 60 — integrated release candidate
Combined commit ac9c0f922bbb0376cd254f33904f3fa94f81bb20 passed Validate app (48955243491), dependency audit (48955243500), and Browser acceptance (48955243641): 30 passed, zero failed, two intentional skips. Both real origin-outage scenarios passed; mobile layout passed. WebKit setOffline emulation remains skipped and actual iPhone cold launch/airplane mode is not verified.
The combined branch was 155 commits ahead of main and zero behind before phase 61 changes. PR #13 has been retargeted to main as a single draft integration candidate; it includes #12 and its subsequent fixes. Keep #12 unmerged and close it as superseded only when the integrated candidate lands. No production merge or deployment was performed.
The last green combined static site artifact is https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48955243641/artifacts/16608613322 (14-day retention). It is a static build, not a hosted preview. To test from an iPhone, serve the extracted site at /chess-opening-trainer/ over HTTPS (trusted certificate) on a private preview host, then follow the physical acceptance checklist above. localhost-only desktop preview does not establish real-device offline behavior. Do not use public personal data or enable cloud sync for preview. Use synthetic games.
Remaining gates: main-targeted combined CI including new benchmark; physical iPhone acceptance; explicitly review remaining development-only dependency findings; release/rollback plan and production smoke test. If no device is available, report this blocker rather than presenting emulation as physical verification.

## Phases 68–69 — release readiness and framework risk review
The integrated pre-phase commit acb8861 passed all five workflows: 361 unit tests, 36 ordinary browser cases, two synthetic sync cases, and the separate 10k benchmark. Four ordinary browser skips include the two pilot-only cases. Svelte check had zero errors and three warnings. Main cc16813's Pages deployment run 48945940128 built successfully but failed at site creation (Resource not accessible by integration). Repository metadata confirms public visibility; a repository administrator must enable Settings → Pages → Build and deployment → Source → GitHub Actions. See https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site . Do not change repository visibility or broaden token permissions. Deployment workflow now requires preconfigured Pages, guards main-only publication even on manual dispatch, and disables cloud configuration in production. Once enabled, verify Pages setup and successful deployment, then test the integrated build and upgrade/rollback. No deployment or merge has occurred in these phases.

Compiler-warning causes addressed: initial prop capture in the keyed repertoire pilot, and unused homepage CSS. README now describes this fork and expected URL, not the upstream site's live status. Latest validation is required.

### Security review
Audit run 48957354623: three affected development-tree packages (one high, two low); zero runtime-only findings. Compatible update candidate still leaves the same findings. Reported advisories: enhanced form redirect GHSA-pfhg-q3qv-9q6r, prerender cache-control XSS GHSA-27mw-82g8-phjj, remote form DoS GHSA-3r8g-jcqq-3p5j, query.batch collision GHSA-6cf5-gc4q-fm3x, cookie serialization GHSA-pxg6-pf52-xh8x; adapter-static also affected through dependency chain. Static GitHub Pages hosting does not run a SvelteKit server; this reduces exposure to server-side form, query and cookie paths, but does not establish that the client or build-time prerender path is unaffected. Treat the findings as open, not resolved or accepted. Check actual build output and advisory applicability before accepting residual risk. Do not force upgrades.
The audit-proposed SvelteKit 3.5.2 and adapter-static 4.0.1 are tested by a separate Major dependency upgrade experiment workflow, without altering the release lockfile. It attempts ordinary dependency resolution, clean install, tests, type checks, build and audit; captures a proposed patch only as an artifact. A failed experiment is useful evidence, not a production regression. If successful, review the patch and apply in a separate migration branch; run all browser suites and upgrade tests before adopting. No assumption of compatibility or resolution until measured.

## Phases 70–72 — published local-first beta
Pages configuration was saved by repository owner. Retry 48945940128 succeeded. PR #13 was merged as bd5fa388260635f3505f03506e5679a6f22cd3bc, including PR #12. Integrated deploy 48958972709 succeeded and reported https://cgaoat328.github.io/chess-opening-trainer/ . The beta is intended for real-device acceptance, not final certification. The old main cc168136958078ec266572b22332b6484d9c855f is the rollback reference; preserve private backups before testing upgrades. Do not clear site data to update. Cloud remains disabled; framework advisories remain open.
A separate Published beta smoke workflow tests the hosted address on Chromium and WebKit using fresh synthetic browser contexts, checks homepage/build identity, dashboard, analysis, settings and offline cache readiness. It neither uploads personal data nor deploys the candidate. Physical iPhone Home Screen, airplane mode, real history import, and upgrade/backup recovery remain manual gates. A successful deploy is not by itself confirmation of user-visible functionality.

## Second beta and local review of phases 84–85

Commit `2bd7da2` merged the second beta through phase 83. See the [roadmap](roadmap.md) for the implementation inventory and outstanding decisions.

Local Linux validation on 12 December 2026 used Node 24.22.3 and Playwright 1.56.1. The default unit run passed 419 tests. The separate opt-in benchmark passed at 1,000, 5,000 and 10,000 synthetic games. Svelte and TypeScript reported zero errors and warnings. The production build succeeded at `/chess-opening-trainer`.

The core browser run passed 55 cases with three intentional WebKit skips. Both browsers passed the disconnected-origin test. After the result and identity changes, the affected account, filter and PDN cases passed again on Chromium and mobile WebKit. Both also passed the extended checkers transfer and backup test. The isolated simulated Supabase pilot passed on both browsers. No hosted release, real device, live account or database verification was performed.

The runtime npm audit found zero vulnerabilities. The full audit reported one high finding in SvelteKit and two low findings in adapter-static and cookie. Keep the dependency review open. No dependency or deployment changes are included.

## Phase 86 — dependency review

The 2.x line ended at the installed Kit 2.70.4 in the registry checked on 12 December 2026. Its audit included Kit ranges through 3.1.0 and cookie below 0.7.0. An override for cookie alone would leave the framework advisories open. The candidate uses exact versions of Kit 3.5.2, adapter-static 4.0.1 and Svelte 5.60.2 with normal peer resolution. Both locked npm audits returned zero findings. No forced fixes, ignored advisories or runtime dependency changes.

Migration checks cover the TypeScript parent config, browser flag, static route base and service worker. Kit 3 emits paths relative to the worker scope. Joining each to that scope preserves both root and subpath deployment. The supported compatibility alias for existing $lib imports emits a deprecation notice. Convert to package subpath imports before removing the alias in a future upgrade. The earlier major candidate workflow now tests the same pinned framework versions.

## Phases 87–90 — local verification on 12 December 2026

The final Node 24 run passed all 428 tests across 68 files with both benchmark flags enabled. Type checking reported zero errors and warnings. The Kit alias deprecation still appears during setup. Both root and Pages-path builds succeeded. A fresh npm ci and Pages build were exercised in an isolated checkout.

Browser results came from separate local runs. Core and checkers passed 57 cases with three intentional WebKit skips after migration. Import and PWA acceptance passed eight cases on a clean candidate build. The simulated sync pilot exposed an illegal fetch receiver during authentication. Binding the default fetch to the global object fixed it. Both pilot projects passed on rerun. See [import measurements](library-benchmark.md) and [mobile acceptance boundaries](offline-pwa.md). The deployed site, real accounts and production database were untouched.

## Phase 105 extended candidate — acceptance boundaries

The QR/LAN baseline at `850ba6f` passed all six workflows, including the separate LAN browser suite. Later work adds private proposals, shared annotations, remappable directional controls, two-stage voice sessions, presenter layouts, annotated study import/export, bot checkpoints and a configured HTTPS companion. The TLS candidate `b8edbc0` passed application validation, dependency audit, benchmark, major dependency checks and isolated sync. Browser acceptance was still running at review. A subsequent candidate adds synthetic speech/gamepad input tests, correct board orientation on distance panels and an HTTPS capability probe before sending the creation key. All final-head checks must pass; prior green builds are not a substitute.

Release gates still open:

- Repeat intermittent disconnected-origin WebKit navigation failures; preserve existing assertions and logs. Test actual iPhone Safari and installed Home Screen, with offline engine, cache/IndexedDB, storage and upgrade/restore scenarios.
- Use physical phones and a shared display on trusted Wi-Fi. Scan QR codes, exercise each role, private proposals, annotations, comparison, game save/reset, disconnect/rejoin and stale commands. Record OS, browser, build and network isolation.
- Test real microphone permission, recognition, TTS, ambient noise, PiP, focus loss and a paired controller. Synthetic input tests do not certify these APIs or hardware. Keyboard-style controls and typed commands remain fallbacks.
- Verify actual Chess.com/Lichess imports and PGN/PDN exchange using authorized accounts and disposable data. Retain private backups and validate update/rollback against the existing beta.
- HTTPS hosting is an opt-in pilot requiring trusted certificate, authorized host, network/security/cost review and cross-network acceptance. OpenSSL is needed for the ephemeral-certificate integration test. No public service, database or production sync changes. Keep the PR draft until release gates and owner approval are recorded.

Deliberately deferred: durable room recovery/host migration, tournament clock/adjudication, automatic personal-puzzle history/scoring across rooms, physical checkers-specific gamepad/voice movement, and unrestricted public room creation. Manual group challenges do not write individual training records. This is a scoped local-first release candidate, not a claim that every optional enhancement or device is complete.
