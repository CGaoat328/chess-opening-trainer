# Local-first engineering handover · 13 December 2026

> **13 December · Assignment 02** — [Draft #21 and implementation evidence](assignment-02.md) update the earlier baseline below. Follow the [functional specification](functional-specification.md), [requirements matrix](requirements-traceability.md) and [pending device checks](physical-acceptance.md). Release approval remains open.

Review branch `stabilization/local-first-rc`. The release decision remains open. No remote branches were changed. Verify the GitHub heads again before publishing a draft.

## Verified baseline

[Main at 2bd7da2](https://github.com/CGaoat328/chess-opening-trainer/commit/2bd7da263bfb0bf144dd25e6b7167f1d58ac4f13) is the previous beta. Its [Pages workflow](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48965299119) and [audit](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48965299086) succeeded. Live site identity and a usable rollback artifact still require verification. The five open PRs were drafts with no review threads when checked. Results below are for their head SHAs, including jobs missed by branch filters.

The most recent confirmed six-workflow baseline on #16 is [d339815](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49051100242), 45 commits behind its head. Checked the commit runs back from 9efcbbc. Use this as a regression comparison only. Later product changes and prototype tests need their own evidence.

| Draft | Head and target | Verified Actions evidence |
| --- | --- | --- |
| [15](https://github.com/CGaoat328/chess-opening-trainer/pull/15) | 90aac59 → main | All seven runs passed, including [SQL isolation](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48968551559), auth build, [browser](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48968551463), validation, benchmark, audit and simulated sync. Diverged from main at bd5fa38, 76 commits behind and 43 unique. |
| [16](https://github.com/CGaoat328/chess-opening-trainer/pull/16) | 9efcbbc → main | Validation, audit, simulated pilot, benchmark and dependency experiment passed. [Browser failed](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49065762414). Teaching overlay offset was 6 px against a strict <2 px threshold. Disconnected test cleanup lost its request context and subsequent requests returned empty responses. WebKit rollback still showed the candidate SHA. |
| [18](https://github.com/CGaoat328/chess-opening-trainer/pull/18) | c169341 → #16 | [Cancelled](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49079973448). Preflight, UX comparison and rehearsal succeeded. Browser job incomplete. |
| [19](https://github.com/CGaoat328/chess-opening-trainer/pull/19) | d588034 → #18 | [Failed](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49085275115). Preflight, UX and rehearsal passed. Chromium core 92 passed / 4 skipped. WebKit core 86 passed / 9 skipped / 1 failed (navigation). Both LAN projects 13 passed / 3 failed. |
| [20](https://github.com/CGaoat328/chess-opening-trainer/pull/20) | dfe0d46 → #19 | [Scale only](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49083216358) passed CPU and both browser profiles. See [50k measurements](release-acceptance.md#december-13-scale-and-controller-checkpoint). |

## Integration and review order

1. Review #16 against the deployed beta, concentrating on restore, original records and LAN authority. #18 branched at fd8f751. Five later #16 commits affect only the product register. Preserve those requirements alongside the 266 unique #18 commits.
2. Review #18 and its 33 follow-ups in #19 together. #19 retains the underlying trainer, uses the rendered Chessground surface for interaction overlays, isolates offline recovery, requires backup preview, adds late quota rollback coverage and releases the controlled document for service worker activation. Recheck the earlier failed journeys on the combined build.
3. Review only `git diff c085dd2..dfe0d46` for #20. Its five commits add benchmarks, tests, workflow and notes. Its tree lacks 26 subsequent #19 commits. Local merge 6099f6e preserves both histories and bd6f03a restores the #16 register. All four local-first heads are ancestors. Avoid reapplying these changes or merging older feature branches by name.
4. Review the stabilization delta with `git diff bd6f03a..HEAD`. After authorization, publish one main-targeted draft for the combined tree. Require validation, browser, audit, simulated pilot, library and major-dependency experiment results and manually run prototype scale on that same SHA. Keep main unchanged pending release approval. Reconcile newer commits by ordinary reviewed merges and repeat affected checks.
5. Keep #15 separate. A non-mutating Git merge-tree check reports a content conflict in `src/lib/sync/supabase.ts`. Auth, outbox and pilot tests also overlap. Reconcile ownership, revisions and deletion semantics in a dedicated service review. No SQL migration or production enablement belongs in this candidate.

## Regression evidence

- **Room status** — On bd6f03a Chromium reproduced three failures. Two returned “black to move· Revision 0” and one timed out without a matching status. The #19 WebKit log shows the missing space on all three. Svelte strips the leading static space inside the metadata span. 32ec10f emits the separator explicitly. The original exact turn, revision, role, move-history and draw assertions remain.
- **Navigation** — The #19 WebKit failure waited for a closed menu. The test made an immediate visibility decision on a client-rendered shell. 6940fe0 uses the layout breakpoint to require a visible, enabled compact button before opening it and checks the destination URL as well as focus, bounds and disclosure state. The original timing is a diagnosis from source and CI.
- **Board diagnostics** — 5d1c742 removes obsolete Analysis header and Play active-player selectors. PlayerStrip already owns the turn label. Review clamps the requested ply to the incoming moves before subsequent edits. No visual redesign, rule, storage or backup format change. bce8bd1 cleans eight whitespace findings against main and excludes generated evidence.
- **Timed draw** — Chromium locally timed out awaiting the offer. The trace recorded start at revision 0, move at 1, pause at 2 and a stale White offer at 2 rejected with HTTP 409. Black's original paused display could satisfy the old wait. 0112234 requires both clients at revision 3 with the clock paused before the offer. Server rejection and all existing assertions remain intact.

## Remaining development register

| Order | Work and exit evidence | Dependency |
| --- | --- | --- |
| P0 | Repeat full CI on the combined head, including detached-origin reload, strict overlay alignment, fixed pairings, stale command rejection, v1/v2 preview, quota rollback and retry. Treat any lost original, illegal move or role bypass as a stop. | Published review branch and CI |
| P0 | Rehearse upgrade, interrupted restore and rollback on a disposable HTTPS origin. Verify IDs, raw PGN/PDN, variations, training events and export counts against a known fixture. Preserve a private compatible backup and previous build. Older clients cannot consume every PDN or v2 record. | Release owner, previous artifact, isolated origin |
| P1 | Exercise Safari and installed iPhone cold starts in airplane mode, Stockfish, storage pressure and touch. Pair TV and independent phones over trusted Wi-Fi, test reconnect, controller roles, audio, voice, Bluetooth and gamepad. | Physical devices and secure context |
| P1 | Confirm incremental Chess.com and Lichess imports, interruption, duplicate replay, rate limits, study handoff and external PDN compatibility. | Approved test identities, API access and reference files |
| P1 | Review play → save → review exact ply → Analysis → card → statistics. Compare full, half and minimum desktop windows against refined Analysis, including height, outside coordinates, flipped board and scrolling. Keep Play comparison modes until owner sign-off. | Owner workflow and usability acceptance |
| P2 | Consolidate overlapping trainer, review, card and study entry points only after verifying deep links, separate session state and recovery. Cards support one authored line. Guided demonstrations, custom reports, result-only play and tournament clocks have open scope. | Product scope decision |
| P2 | Track the Kit alias deprecation and unsupported Chessground package separately with compatibility tests. Reconcile duplicate benchmark workflows and retain opt-in high-volume checks. | Maintenance review |
| Separate | Resolve #15 conflicts, rehearse tenant isolation, consent, quota, cancellation, conflict recovery and service rollback. | Explicit service authorization, credentials and cost review |

See [release gates](release-acceptance.md), [restore boundaries](restore.md), [workflow plan](workflow-acceptance.md), [prototype history](ux-play-prototype.md) and [feature audit](feature-audit.md). Keep generated traces private because they may contain ephemeral room invitations.

## Local verification ledger

Linux x64, Node 24.22.3, npm 11.19.1, Playwright 1.56.1 with Chromium 141 and WebKit 26.0. Browser runs used synthetic data on loopback. WebKit initially failed to launch due to missing system libraries. The reruns used Debian trixie libraries extracted under /tmp and linked into the temporary WPE runtime. Playwright's system library preflight was skipped after verifying a real WebKit page could launch with these libraries. No package manifests or system installation were changed.

| Revision | Verification | Observed outcome |
| --- | --- | --- |
| bd6f03a | Clean npm ci, root build, npm test, npm run check | Stockfish assets copied, build passed, 653 tests passed and two opt-in tests skipped, 0 errors and 10 warnings. Three Chromium LAN failures reproduced. The initial WebKit launch failures were environmental. |
| 32ec10f | Root build and independent LAN suite | Chromium recovered the three reported cases. A separate timed draw race surfaced during the run. |
| bce8bd1 | Clean npm ci, Pages build with BASE_PATH=/chess-opening-trainer, browser-tests/release.config.js against a separate locked checkout of 2bd7da2 | Both same-origin upgrade and rollback scenarios passed, including extended data recovery. |
| 0112234 | npm run check, npm test, git diff --check against main | 0 errors and 0 warnings, 653 passed and 2 skipped. Kit still emits a separate alias deprecation. Diff clean. |
| 0112234 | RUN_LIBRARY_BENCHMARK=1 RUN_IMPORT_BENCHMARK=1 npm run test:unit -- --run --maxWorkers=1 src/lib/personal-history/{library,import}-benchmark.test.ts | 2/2 passed, up to 25k synthetic records and three repeated 3k imports. Concurrent browser load makes the timings unsuitable as a performance baseline. |
| Integrated lockfile | npm audit --package-lock-only with and without --omit=dev | Both found zero vulnerabilities. The lockfile was unchanged throughout stabilization. |

Run the [browser commands](browser-testing.md) on separate root and Pages builds. Use the complete Playwright default suite for all core specs. The [browser workflow](../.github/workflows/browser.yml) describes the previous-beta checkout and the UX comparison. Keep the pilot disabled during ordinary builds. For the separate scale run set RUN_STORAGE_BENCHMARK=1 and pass scale.spec.js to Playwright.

### Additional findings during the combined run

The first LAN suite on 32ec10f passed 30/32. Besides the timed draw failure, WebKit completed compact focus navigation but the Close room button disappeared during cleanup. An independent Chromium probe on 6990f0c opened Room management and navigated back one study position. On receipt of revision 1, the native disclosure closed. The compiled update block assigned the global expansion preference whenever it refreshed the button state. This also affected users who needed to interact with controls between polls.

Commit ae0723b isolates the expansion preference from those updates. Individual native toggles persist across room snapshots. Explicit group changes still update the controls and a new challenge still requests expansion. The same probe stayed open after revision 1. The added compact test checks that the Close room button remains visible across a confirmed revision without exposing the pairing section.

| Revision | Check | Result |
| --- | --- | --- |
| 6990f0c | Checkers draw, both checkpoint paths and timed chess draw on Chromium and WebKit | 8/8 passed using the revision checks from 0112234 |
| bce8bd1 | Full default Pages suite | 180 passed, 13 skipped, 1 failed. Chromium 93 passed, WebKit 87 passed. Both offline-proxy scenarios, navigation and strict coordinate coverage passed where enabled. WebKit remained on Round 1 after clicking Start next round. |
| ae0723b | Fixed series rerun, unmodified assertion and three fresh WebKit runs on a separate loopback proxy | 3/3 passed. No confirmed cause for the single missed transition. Retain the original failure and monitor CI. No match rules or save guards changed. |
| ae0723b | Room unit tests, npm run check, npm ci, npm test, root and Pages builds | 101 room tests passed. 0 Svelte errors and warnings. Full unit suite 653 passed, 2 skipped. Both builds passed. |
| ae0723b | npm --prefix browser-tests test -- --config lan.config.js | 32/32 passed (16 per browser), including focus, manual disclosure, controller and spectator links, stale command handling and checkpoint recovery |
| ae0723b | npm --prefix browser-tests test -- --config release.config.js | 2/2 passed against previous beta 2bd7da2. No storage clearing. |

The preliminary standalone scale invocation hit a stale Vite preview lock. A redundant sample run also found the test port occupied. Neither started any scenarios. Use one Pages runner at a time with the disconnected proxy and enable scale in that suite.

## Final local candidate · ae0723b

The full Pages rerun used `BASE_PATH=/chess-opening-trainer npm run build` and `RUN_STORAGE_BENCHMARK=1 npm --prefix browser-tests test` on ae0723b61336fdb9035e633922e5aee653615eea. **185 passed, 9 skipped, 0 failed** in 13.4 minutes. Chromium passed 95 and WebKit passed 90. Both passed the fixed match series, strict turn and history checks, menu navigation, restore recovery, disconnected-origin checkers and Stockfish, and scale profiles. Chromium also passed the Analysis split-window sweep. Five skips are existing WebKit exclusions for direct offline emulation and desktop input or resizing. Four were the separate pilot cases.

A second checkout at ae0723b used only the synthetic build values and request interception from [the pilot workflow](../.github/workflows/sync-pilot.yml). `RUN_SYNC_PILOT=1 npm --prefix browser-tests test -- sync-pilot.spec.js` passed 4/4. This exercises the local repertoire pilot. It provides no hosted-service evidence or verification of the separate #15 implementation.

| Synthetic operation at 50,000 games | Chromium ms | WebKit ms |
| --- | ---: | ---: |
| Reload My Games | 1166 | 1407 |
| Replay 200 plies | 207 | 208 |
| Load statistics | 3596 | 2954 |
| Group opponents | 167 | 169 |
| Search and drill down | 80 | 259 |
| Export CSV | 203 | 250 |
| Separate 40-ply Stockfish analysis | 6261 | 7309 |
| Reopen cached analysis | 198 | 339 |

Both browsers verified 50 rendered group links, all matching groups and 50,001 CSV lines including the header. These are single-run local observations without an approved latency threshold. Remote branch tips matched the original inventory at recheck. The subsequent documentation commit changes no executable files. The review branch has no GitHub Actions results of its own. Windows, physical-device, owner UX, real account, service and production gates remain open. Preserve the transient match failure above in future triage.
