# V1.0 release gate — consolidated candidate

Status: HOLD. See [current V1 feature inventory and acceptance](v1-feature-inventory.md) for the 15 December reconciliation, latest verified baseline and outstanding blockers. Candidate branch release/v1-consolidated begins at PR #60 9dce634, which includes the integrated Codex recovery work from PR #57 and subsequent adaptive bots, repertoire, tournament, contact and checkers features. PR #56 is retained as an independent recovery baseline; do not merge its full tree over the development lineage. Compare any remaining recovery commits before transferring them. No production changes or hosted data access.

See [mobile beta acceptance kit](mobile-beta-acceptance.md) for synthetic fixtures, explicit stop conditions and device log. The added no-engine offline control is diagnostic and does not replace either mandatory offline scenario.

## Exact-head acceptance

All gates must be assessed against the final candidate SHA, not an earlier feature branch. Automated checks: beta preflight (typecheck, units, cloud-disabled phone build), competitive and import journeys, four full-regression shards, real-browser integration, and both offline isolation scenarios five times without retries. No skipped or failed required scenario is a pass. Preserve existing known browser-specific exclusions and record them explicitly. Do not disable assertions or increase timeouts to hide failures.

| Gate | Baseline evidence (not candidate acceptance) | Required |
|---|---|---|
| Typecheck and unit | PR60: 813 passed, 2 skipped, zero errors/warnings | exact head |
| Checkers retry | PR60: 16 integration passes, 2 failures locating Search label | explicit accessible names, rerun all integration |
| Competitive/import | PR56 and 57: 156 passed, 2 skipped; next invocation failed Vite preview lock | own child process and graceful shutdown; run both suites |
| Offline engine/navigation | PR56: 3/5, page.goto termination/internal error after engine success and later route | 5/5 and full regression |
| Offline saved moves | PR57: 4/5, saved acknowledgement observed but e4 scoresheet absent after reload | 5/5 and full regression; distinguish record durability from receipt, restore and UI |
| Data integrity | synthetic integration previously passed | exact-head import, backup/restore, conflicts and upgrade/recovery |
| Installed app | unverified on physical iPhone | isolated HTTPS origin, Safari and standalone force-close/reopen, airplane mode, saved moves, engine, updates |
| Desktop | partial prior testing | full/half/quarter screen, keyboard, timed play, real import volumes |
| Real history | not accepted | consenting owner accounts, repeat incremental import, compare original PGN and counts |
| Deployment | hold | owner acceptance and separate explicit promotion approval |

## Release scope
Core local chess/checkers, bots, review, analysis, trainer/repertoire, imported game library, statistics, basic coaching, backup, basic round-robin, offline PWA. No new experimental expansion during stabilization. Existing optional voice/controller feature flags remain; preview defaults off. Hosted synchronization, public rooms beyond existing authorized setup, remote family sharing and calibrated human-like bots are not release dependencies. Cloud sync remains disabled; no production database migrations.

## Workflow
Stable = current production origin, unchanged. Candidate = this consolidated release branch; fix defects in place and rerun gates rather than stacking more feature PRs. Development = ongoing work after candidate stabilization, using a reviewed accepted baseline. Experimental = optional isolated branches. Keep history; no force-push, premature merging or production promotion. Do not clear user browser storage. Keep backup files off the tested origin. Before preview deploy use synthetic records, old/new update test, compare IDs and notation, rollback/re-upgrade and verify full restore. Record physical acceptance with OS/browser/SHA and remaining failures. Candidate is not V1.0 until gates and owner acceptance complete.

## Current changes
Explicit accessible names for checkers review selects; direct Vite child ownership and Playwright graceful shutdown to address a demonstrated sequential-suite lock failure. These changes are pending exact-head verification and do not purport to solve the WebKit disconnections. No production deployment.


## Stabilization pass — 1c6bebd evidence and follow-up

The exact-head baseline passed preflight (813 tests, two skipped, no Svelte errors or warnings), 18/18 integration, and competitive/import suites (156 + 14 passes, two skipped). This confirms the prior checkers label fix and sequential Vite process cleanup on that head. Full regression passed one of four shards; two failures were the same stale tournament assertion (last table cell now contains informational SB rather than points), and another was disconnected WebKit navigation. Both repeated offline jobs passed 4/5; saved-move failure artifact 16843493921 shows a saved acknowledgement followed by a reload where IndexedDB reports its server connection lost. The app refused to create a new game. This does not establish whether the committed record survived; navigation failure remains distinct and its underlying cause is unproven.

Follow-up: label the standings table and target the actual points cell in the regression, retaining the expected score and existing restore assertions. Retry startup reads within the same document, keep the existing receipt confirmation and bounded database reconnect logic, guard against concurrent retries and late completion after unmount. Strengthen the existing injected read-failure test to attempt a second failed read, then recover the original move without a document reload and verify exactly one saved game. No retries were added to the real offline acceptance tests and no service-worker/cache behavior was changed. These fixes require exact-head validation. Production remains on hold.

## Consolidated validation handoff

The current SHA and workflow links are tracked in [draft PR 61](https://github.com/CGaoat328/chess-opening-trainer/pull/61). Keep the release on HOLD. The following evidence is scoped to the indicated builds.

| Area | Status | Evidence or remaining work |
| --- | --- | --- |
| Integration | Complete | Preserved the PR 60 lineage and fast-forwarded the compatible upgrade test work. The installed-origin workflow uses the push SHA. |
| Recovery and update safeguards | Complete | Guard navigation after failed saves and unload during pending writes. Limit repeated manual worker checks across document loads within a tab. |
| Candidate 6d86e20f02618cbec65acb29a8e022c76cbfb857 | Passed | Type check clean, 813 unit passes with two optional benchmarks skipped. Both benchmarks passed separately. Integration 18, competitive 156 with two skipped, import 14, full regression 400 with 14 skipped. Exclusions include input and device variants, optional cloud and performance cases and WebKit offline emulation. |
| WebKit offline | In progress | On 6d86e20 saved moves passed 5/5, engine navigation 3/5 with two internal navigation errors. The new worker retries a failed cache lookup or response read once for known shells before network fallback. Root cause remains unconfirmed. Require both 5/5 without test retries. |
| Installed update | Blocked | Compared 7d7f4e5a7135f2d2b2c78ffb898adc86ee3de454 and 6d86e20 with synthetic data. Moved off WebKit-restricted port 4190. With five seconds closed, Chromium passed upgrade, rollback and re-upgrade. WebKit missed the old SHA on rollback. Immediate reopen is also unproven. Inspect active and waiting workers and returned HTML on first reopen. Preserve storage and exact version assertions. |
| Usability | Requires physical testing | Local WebKit simulation on 6d86e20 kept the board square without horizontal overflow at 820×1180, 1180×820, 640×800, 390×844 and 844×390. The 208 px landscape board needs touch review. |
| Hosted beta and synchronization | Deferred | No verified preview. Keep sync disabled. No live database tests. |

### Device acceptance

Record device, OS, browser, installation mode and SHA for each run. Use synthetic data on an isolated origin.

- Verify the existing chess-beta project link and a cloud-disabled build. Exclude credentials, environment files and personal game data. Use only an explicit preview target when deployment resumes. Confirm the served SHA, worker scope and absence of sync traffic before testing.
- Install separately on iPhone and iPad. Check portrait, landscape, split view, keyboard, labels, tap and drag, promotion and checkers multi-jumps.
- Save e4, background, terminate and reopen offline. Verify one matching game and scoresheet. Exercise book, engine, review, import and repertoire without a connection.
- Export a backup outside the origin. Compare IDs, notation, settings and repertoire through update, rollback, re-upgrade and restore in a disposable profile. Test immediate and delayed reopen. Stop on stale version, lost writes or duplicates. Leave the existing phone installation untouched.

## Timed-computer rollback acceptance

A newer build supports clock-bearing computer games that older builds did not support. The installed-origin test must preserve original records, clock metadata, identities and modes through upgrade, **read-only rollback**, and re-upgrade; new-build timed games must resume paused with their saved times. Do not open or play timed computer records or import a backup containing them on an older incompatible build. Full legacy editing compatibility is not claimed. Test and document this limit before approving any rollback involving user data. Keep a verified external backup; do not clear site data. Active same-tab training checkpoints are not part of portable backups.
