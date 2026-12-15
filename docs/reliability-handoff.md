# Daily release and development handoff · 15 December 2026 UTC

## What is running

Main and the initial local work branch were at 2bd7da2. GitHub Pages deployment 48965299119 and the dependency audit on that push succeeded. The Vercel connector reported chess-beta-theta.vercel.app READY at 7d7f4e5, newer than the December pause note. An installed phone may still run another cached build. Preserve its origin and data. No push, new PR, deployment, hosted migration or real-account transfer was made here.

The newest open feature PR found was #55 at 0982ab7 on feature/tactical-performance-and-coaching. Its push checks passed (49444459541 preflight and 49444459470 reconciliation). These checks do not cover repeated offline isolation. On #49, preflight, regression and isolation failed (49439604735, 49439609237, 49439604272). On #51 regression passed (49442103511), preflight failed in the mobile scoresheet assertion (49442103506), and offline isolation failed with internal navigation errors (49442103495).

## Integration decisions

| PR heads | Finding |
|---|---|
| #36 d32446f | Independent analytics commits. #49 already transferred the metrics, panel, tests and browser journey. Compared the metrics with #55, which also excludes checkers. Avoid remerging. |
| #37 7104fd6, #38 a11aa33, #39 1702807, #40 e71b7b5 | Daily UX, regression sharding, explicit start and draw verification. #38 diverges by one workflow commit. Use the later full regression workflow. |
| #41 232fe8f, #42 cec364a, #43 e084e86, #44 188fcdb, #45 d85a4b1 | Active-game cleanup, compact controls, Home, competitive guards and engine cancellation are ancestors of #55. |
| #46 a212407, #47 33acf32, #48 139b617 | Account entry points, opt-in foreground refresh and private game projection are in the consolidated lineage. |
| #49 f04cfe3, #50 5d5f658 | Shared consolidation base. #50 has independent integration test commits. Game reconciliation spec matches #55 exactly. |
| #51 0bf1934 | Independent recovery branch based on #49. Retained for release. Transferred source and browser changes with a three-way patch onto development without replacing newer workflows or notes. |
| #52 6f5a1c0, #53 009664b, #54 e086ecb, #55 0982ab7 | Development only. Report transfers, verified insertions, authenticated reads, analysis workspace and tactical coaching stay separate from the recovery candidate. |

## Implemented locally

- release/daily-recovery starts at #51. Commits 0ff057b, 55d2218, 1a19610, 9875c6a, 2168ed1, 602ac46, eb8df97, 2a0a424 and 933323b remove unused Home CSS, drain idle analysis workers, harden saves, enable CI branch filters and recover opaque worker startup errors. Release remains gated.
- development/reliability starts at #55. Recovery integration 565fbca, shared fixes 75e3221, d73a516, 4d34527, 18765ff, 0b2b505, 03298e0, c81891c, d5bbb00 and aeacfc8. Both branches keep manual retry and existing offline tests.
- Development only 4a8035e adds Tactical to the existing bot choices, using training line evidence for absolute pins, discovered checks and verified skewers within the strength window. It shares existing PGN metadata and auto-style selection. Old versions may not recognize that new style.
- Development only ba41797 exports the entire filtered outcome group with search budget, game, ply, FEN and local review link. Export includes opponent names. The same CSV quoting and formula safeguards serve results and positions.
- Development only 2b7cfd7 bounds streamed identity and library reads before parsing and cancels if the session changes. Limits are 256 KiB for identity and 4 MiB plus 8 KiB per requested row for the JSON envelope. The decoded payload cap remains 2 MiB per record. Oversized responses fail closed. No live caller enabled.

## Observations and design references

The local board trace at 4d34527 showed e4 and Black to move alongside an explicit IndexedDB server loss after the initial retry. Writes now request strict durability, retain the restore lock through abort, preserve request errors and retry the same ID after 250, 500, 1000 and 2000 ms for observed server loss or closing connections. Unspecified UnknownError retains one retry. A failure still offers manual retry. A blocked open that later succeeds is closed. Browser tests abort after put success and inject three failed writes. Browser storage can still be evicted.

At 9875c6a a WebKit trace showed failed worker JS loading with a terminated connection and an empty worker error after a successful offline book read. The first handler replaced the worker once after 250 ms only for a message-less pre-handshake error, preserving the initial deadline. Constructor exceptions still expose manual retry. This is separate from WebKit navigation failure. No service worker cache policy was changed. The trace does not establish why WebKit lost its connection or prove the OS killed a process.

[Stockfish 18](https://github.com/official-stockfish/Stockfish/blob/sf_18/src/search.h) uses 1320 as the UCI Elo floor. The local style bot instead samples full-strength MultiPV lines under heuristics. Targets are approximate, manual selection stays available and adaptation still pools local device history. [Maia](https://github.com/CSSLab/maia-chess) uses Lc0 weights. [Maia-2](https://github.com/CSSLab/maia2) documents MIT code and released rapid/blitz weights. Evaluate inference cost, offline storage, rating populations and prediction quality separately before shipping a model. No third-party code or models were copied.

[OpeningTree](https://github.com/openingtree/openingtree) filters PGNs into a move tree. [En Croissant](https://github.com/franciscoBSalgueiro/en-croissant) combines provider history and UCI analysis. [Lucas Chess](https://github.com/lukasmonk/lucaschessR2) separates play and preparation utilities. [Lichess metrics](https://github.com/lichess-org/lila/blob/master/modules/insight/src/main/InsightMetric.scala) distinguish time, accuracy and CPL. Keep denominators and verified source positions available in existing statistics. Direct product pages returned proxy 403, including Chess.com Insights. Current subscription coverage remains unverified.

## Scope and acceptance backlog

| Area | Current boundary and next action |
|---|---|
| Everyday play | Implemented local chess and checkers, saved games, bot play, competitive restrictions and recovery UI. Verify undo, rematch, clock continuity across sleep, timed tournaments and the entire scoresheet flow on physical hardware. |
| Trainer and analysis | Existing opening, repertoire, PGN/PDN/FEN, puzzles, lesson, endgame and variation workflows remain. New evaluation recovery tested separately. Complete keyboard, touch, progress portability and long-session cancellation acceptance. |
| Accounts | Synthetic deduplication and interrupted Lichess resume exercised. Use consenting real accounts for multiple Chess.com histories and Lichess, repeated incremental scans, original PGN comparison, cancellation, opt-in refresh and provider limits. Keep cloud disabled. |
| Private synchronization | Synthetic game/report reconciliation, library reads and repertoire pilot only. No end-to-end production sync. Before enabling anything, test authenticated A/B and anonymous RLS, token expiry, cross-device conflicts, quota exhaustion, deletion, backups and rollback in an isolated authorized environment. Cross-device training and progression remain open. |
| Statistics and coaching | Filtered outcomes, report evidence, tactical heuristics, targeted review and position CSV exist. Verify large histories, sustained queue pause/resume, per-account trends, reliable clock coverage and longer-term coaching reassessment. No calibrated human model, proprietary grades or time estimates from missing data. |
| Desktop and mobile | Existing competitive, tournament, contacts, private room and modular distance tools remain. No federation certification. Review pairings, tie-breaks, multi-period clocks, quarter/half screens, contrast, keyboard focus and physical touch. Remote friend consent, private family sharing and advanced controller workflows remain unverified or unimplemented. |

### Release order

1. Keep the current installation. Re-run preflight, full four-shard browser regression and five repetitions of both WebKit cases on the exact candidate in CI. Capture the test title, app SHA, failing request, screenshot, trace and any process-exit log. An origin outage can leave navigator.onLine true. The pre-existing WebKit setOffline exclusion is distinct from the real origin-loss tests.
2. Rehearse on an isolated HTTPS origin with synthetic records. Check an old-to-new service-worker update with multiple tabs, rollback and re-upgrade. Compare IDs, original notation, analysis and supplemental records before and after backup recovery. Never overwrite the only backup with an older build.
3. Follow physical-acceptance.md on iPhone Safari and installed PWA, including force-close, airplane-mode cold start, books, analysis, save, reload, reconnect and file retrieval. On desktop verify browser restart, timed play, board fit, keyboard and import volume. Record OS, browser and build for every result.
4. Obtain owner acceptance and separate deployment authorization. Work on live sync and advanced features stays independent. A green local suite alone cannot approve publication.

## Local validation record

Used Node 24.22.3, clean npm installs, the shipped Stockfish 18 worker, Playwright 1.56.1 Chromium and WebKit on Debian 13 with an iPhone 13 profile. The browser cache and missing shared libraries were staged outside Git. The host dependency scanner missed the staged GLES library, so the host scan was disabled after verifying successful real browser launch. No browser assertions were removed. Isolated runs used separate localhost ports and identical origin-loss proxy behavior. Two CPU cores were shared by builds and tests.

- The first combined build passed 10 PWA scenarios on each browser. At 4d34527 the repeated mobile outage test passed 9/10. The saved-move failure produced the database trace described above. The three-write regression failed against that build in both browsers as expected, then passed on the patched code.
- At 9875c6a the five disconnected saved-move tests passed. Three of five engine-navigation tests passed. Both failures showed the empty worker error before evaluation. The new worker test targets precisely this case.
- Development passed 12/12 real-browser integration cases (workspace, game and report reconciliation, rollback, scope and tactical coaching). The Vite dev server logged one module import rejection during the browser transition. No hosted database or real credentials were involved.
- The ba41797 development build passed 20/20 selected desktop/mobile checks covering standard-play restrictions, setup radios, resignation, statistics and CSV, incremental import and deduplication, manual engine retry, transaction abort, and three-write recovery. Later changes to the private reader have dedicated synthetic tests. In isolation, all seven reader/CSV tests and all 25 engine tests passed.
- A development test run that overlapped the engine edit loaded the prior module with the new tests. Two failed with the old worker error text. Use the clean rerun below. The preview build still reports the framework config.alias deprecation, and npm reports chessground 9.2.1 as deprecated. No lockfile or package changes.
- Development checkpoint c81891c passed 798 unit tests with two skipped, zero Svelte errors or warnings, the cloud-disabled root phone-preview build and the Pages subpath build. The phone preview was built locally only.
- Release code eb8df97 passed type checking with zero errors or warnings, Pages build and 26/26 PWA tests (13 per browser), including both the explicit and automatic worker recovery scenarios. On a concurrent full unit run, 776 passed, two skipped and the opening-book sampling case exceeded the 5000 ms deadline. All six tests in that file passed on an unchanged isolated rerun. CPU throttling was recorded, with no cgroup OOM kills.
- The full eb8df97 release unit rerun with one worker passed 777 with two skipped and unchanged deadlines. The old 9875c6a build failed both newly added opaque-error cases, passing the remaining 24. Although eb8df97 passed all 26 once, a five-run isolation check passed only four times. On the fifth attempt the trace showed two terminated requests for the same Stockfish JS path, including the retry.
- Release 2a0a424 and development d5bbb00 use the service-worker-controlled document to fetch the fixed same-origin JS and WASM assets for that replacement. Redirects are rejected, MIME types are checked, the original handshake timeout applies, and object URLs are revoked on readiness or reset. No imported game text or remote model becomes worker code. Browser policy must permit blob workers. Both browser profiles passed the forced fallback with a real evaluation. Test commits 933323b and aeacfc8 additionally cut the origin before engine activation and require a failed uncached probe and a replacement blob worker.
- At 2a0a424, the repeated tests passed 8/10. One failure showed the worker and both document requests for the script and WASM losing their connections. A separate saved-move failure still showed IndexedDB server loss after the bounded retries. Do not claim durable recovery from a sustained database outage. The user must keep the tab open. This build passed 777 unit tests with two skips. Development before direct cache reads passed 798 with two skips.
- Release d60b92f and development 6ec227e now look up those two assets directly in the cache named for the current SvelteKit version, avoiding mixed-build engine files. A miss falls back to a fixed same-origin request. Both browser profiles passed automatic and manual recovery (4/4), including a disconnected origin with forced worker failure and page fetch rejection. Mobile WebKit passed all five ordinary disconnected engine journeys with no runner retries. A successful test does not establish the frequency of failures on Safari. The previous page-fetch implementation fails the strengthened test.
- Development 1f0ca86 adds local notation rescue after persistent failure. It offers the actual pending PDN or PGN when permitted, keeps the failed status and retry button, and excludes unfinished standard and tournament chess. The file cannot restore the full clock or session. This feature remains outside the candidate.

### Final verification and release decision

Development 1f0ca86 passed 798 unit tests with two skipped, zero Svelte errors or warnings, Pages build and four checks across Chromium and WebKit covering standard chess restrictions and a failed checkers save with verified downloaded moves, visible failure, retry and reload. Chess PGN rescue still needs browser acceptance.

Release d60b92f passed Pages build, zero Svelte errors or warnings, 26 targeted engine and storage unit tests and the direct-cache checks above. The 777-test full release run predates the final cache change. The repeated saved-move check passed four of five times. Attempt three showed IndexedDB server loss and an explicit save failure. Hold promotion. Reproduce the database outage on an isolated runner and physical iPhone before treating this as ready. No broader CI or device acceptance is implied.
