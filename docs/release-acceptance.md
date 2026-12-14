# Release acceptance — local-first candidate

> **13 December · Assignment 02** — [Draft #21 and implementation evidence](assignment-02.md) update the earlier baseline below. Follow the [functional specification](functional-specification.md), [requirements matrix](requirements-traceability.md) and [pending device checks](physical-acceptance.md). Release approval remains open.

See the [13 December engineering handover](local-first-handover.md) for the consolidated candidate and subsequent evidence. Earlier results apply only to their recorded revisions.

This is an evidence register, not a declaration of release readiness. Record the exact commit and result for each check. Historical successful runs do not certify a different build. Use synthetic data for testing; do not put private game histories, backups, credentials, room tokens or personal screenshots in Git.

## Current integration evidence · Assignment 06

- cd12d33: Chromium core 118 passed, four skipped, three failed; LAN 16 passed. Six other workflows and browser preflight, UX baseline and release rehearsal passed. The Lichess resume regression passed and all-PDN export reached the subsequent result label check. Fix separator whitespace in both checkers display strings and include the previously staged username test correction. Final verification remains open.

- Last fully green integration before owner UX changes: `5216e9d`, seven workflows passed.
- `b75e277`: six non-browser workflows passed. Browser preflight, UX baseline and same-origin release rehearsal passed. Chromium core: 118 passed, four skipped, two failed. Mobile WebKit core: 113 passed, nine skipped, two failed. Both engines failed on the hidden all-PDN export and Lichess resume controls after the import panel collapsed. The old LAN run was cancelled on advancement. [Original run](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49207679453).
- `cd12d33` corrects the collapsed-panel workflows and integrates the checkers/statistics usability batch. [Exact-head checks](https://github.com/CGaoat328/chess-opening-trainer/pull/21/checks). A successful earlier run cannot certify this revision. The username field test's selector is corrected separately without changing application behavior.
- Owner laptop smoke results are recorded in [physical acceptance](physical-acceptance.md); these do not close D1–D8. Production release and production sync remain unauthorized.
- Previous main SHA: `2bd7da263bfb0bf144dd25e6b7167f1d58ac4f13`. The [production deployment run 48965299119](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48965299119) has successful build and deploy jobs; the deploy log confirms this exact Pages deployment ID on December 12, 2026. The artifact listing was empty at review; no retained production binary was downloaded or hash-verified. Rebuild that exact source with its lockfile for an isolated rehearsal and confirm the authorized rollback procedure before release.
- The corrected candidate `cd12d33` has a retained [static build artifact](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49208725248/artifacts/16715887524) (artifact 16715887524, observed unexpired, listed expiration December 28, 2026). The build, UX comparison and release-rehearsal artifacts are present; final core and LAN acceptance are separate. Do not assume the artifact will remain available after expiry.

### Distribution and source review (partial D8 evidence)

The repository contains the GPLv3 license, README attribution, and About dialog linking the original author, license, repository and exact build commit. The opening catalogue records its pinned upstream revision and CC0 dedication. Lockfile metadata identifies chess.js 1.4.0 (BSD-2-Clause), Chessground 9.2.1 (GPL-3.0-or-later), Stockfish 18.0.8 (GPL-3.0), and Svelte/SvelteKit (MIT). The README credits Cburnett pieces as CC BY-SA 3.0. The engine copy script distributes the lite single-thread JS/WASM binaries verbatim from the installed package. These are source-level observations, not a legal compliance sign-off. Inspect the actual distribution for notices, third-party copyright text and exact corresponding source/build availability, including the engine/NNUE and piece assets. Retain the relevant source and verify links before approval. No license terms were changed.

## Local stabilization evidence · ae0723b

[Verification ledger](local-first-handover.md#final-local-candidate--ae0723b) records the combined branch. Local Node 24 checks passed, including 653 standard unit tests, two opt-in benchmarks, 185 Pages tests with scale enabled, 32 LAN tests, two upgrade and rollback scenarios and four simulated pilot cases. One WebKit fixed series failure on the earlier build passed three isolated reruns and the full candidate run. Its cause remains undetermined. Keep the hosted, physical, workflow and authorization gates below open.

## Scope and release decision

The local-first product includes imports, study, analysis, personalized training, offline play, backups, and trusted-network shared rooms. Optional hosted rooms and production account synchronization are independent service releases; keep them disabled until their own security, privacy, cost and operational checks pass. Do not advertise physical device compatibility from emulation. A failure affecting data loss, illegal moves, authorization, or core workflows blocks release. Explicitly document other known limitations, their workarounds and owner acceptance.

| Gate | Required evidence | Current status |
| --- | --- | --- |
| Build and static checks | Node 24 clean npm ci, unit tests, Svelte/TypeScript checks, root and Pages builds; clean diff | Earlier candidate passes; integrated head needs CI |
| Dependency security | Locked full and runtime audits, review findings, framework migration and license review | Earlier candidate passes; integrated head needs CI |
| Browser | Chromium and mobile WebKit core tests, actual companion independent-profile tests, unchanged offline assertions | Pending final-head result |
| History and scale | Benchmark and resumable import tests; real authorized Chess.com/Lichess imports, repeat without duplicates; compare exported counts, identities, dates and original moves | Synthetic benchmark passes on earlier candidate; live acceptance open |
| Training | Exact evidence links, legal hints and retry, stable completion events, saved plan resume, representative opening/tactics/endgame and checkers scenarios | Automated coverage exists; user workflow acceptance open |
| Interoperability | Annotated PGN/FEN, Lichess study handoff, official English PDN fixtures, round-trip variations and results | Live acceptance open |
| Data integrity | Backup/restore, interruption, quota, multi-tab concurrency, upgrade from current deployed beta and same-origin rollback rehearsal | Synthetic coverage exists; physical upgrade/rollback open |
| Mobile offline | Real Safari and installed Home Screen, cold launch, airplane mode, Stockfish, cache and storage recovery | Open; intermittent WebKit navigation remains a risk |
| TV and controller | Trusted-LAN QR, independent phones, role enforcement, bot/analysis/checkers, reconnection, real HID/gamepad, secure-context speech | Physical acceptance open |
| Isolated sync pilot | Synthetic owner isolation, quota, cancellation and rollback; separate hosted rehearsal before production enablement | Earlier simulated pilot passes; hosted acceptance open |
| Release | Candidate commit, reviewed checks and limitations, private backups, previous main commit/artifact, owner approval, production smoke and rollback decision | Not authorized for production |

## Evidence record format

For each scenario record: gate ID, tested commit, environment and device, commands or steps, expected result, actual result, pass/fail/not-run, redacted evidence reference, and next action. Keep failures visible; repeated passes after a failure do not establish causality. Attach automated run links and preserve traces.

Use [physical offline acceptance](offline-pwa.md), [LAN and controller scenarios](shared-tv-rooms.md#windows-quick-start-and-release-acceptance-candidate), [browser testing](browser-testing.md), [restore](restore.md), [sync](sync.md), and [release stabilization](release-stabilization.md).

## Candidate integration and deployment safety

Stacked draft pull requests may not trigger workflows filtered to the main branch. Integrate reviewed follow-ups into the draft main-targeted candidate, or use an equivalent main-targeted draft. Verify all seven workflows against the resulting head; never count an absent run as success. Do not force-push or overwrite concurrent changes. Main remains the deployed release until explicit release approval.

Before release, record the previous main SHA and successful deployment artifact; export private backups locally. Test upgrade and rollback on a disposable HTTPS origin with synthetic data, including backup format compatibility with older clients. Roll back through a reviewed revert or authorized previous deployment rather than deleting user storage. After release, check public build identity, core navigation, import and offline readiness from a clean profile. Stop or revert if a critical regression appears.

## Focused startup follow-up evidence

The LAN CLI parser blob `6402b27caaff70e1172582c1e03130909b3bd77d` was copied to an isolated local environment and verified by Git blob hash. TypeScript strict compilation and 27 independent Node 22 assertion checks passed (defaults, malformed flags, ports, hostname and TLS key bounds). This is not the repository's Node 24 Vitest or browser run. The full repository could not be cloned from that environment because GitHub DNS was unavailable. Integrated CI and physical acceptance are still required.

## Browser regression follow-up

The browser workflow [49021410488](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49021410488) on `78bfc0d` completed with 116 passes, 2 failures and 10 skips. Both failures timed out selecting the exact accessible name of the gamepad confirm mapping, on desktop Chromium and mobile WebKit. The LAN acceptance step was skipped because the core step failed. Disconnected-origin cases passed in this run; the previously intermittent WebKit navigation issue remains open.

Commit `807d427` adds explicit accessible names to mapping and promotion selects. Existing gamepad assertions remain unchanged. Commit `868f85a` lets the root-path build and independent LAN suite execute after a completed core test step, even if that step fails; failures still fail the workflow. Neither change is certified until final-head CI. See the [retained failure traces](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49021410488/artifacts/16636089960).

## Room server hardening follow-up

Commit `821d9c1` resolves static-file paths before serving and rejects targets outside the canonical build directory, including directory links. It requires a JSON object and exact application/json media type (parameters allowed). At capacity, a closed room is evicted only after its replacement has been validated and constructed; invalid creation attempts no longer remove it. Regression tests exercise HTTP GET/HEAD, in-root assets, links outside the root, malformed bodies and closed-room retention. Linux tests include file links; Windows tests exercise directory junctions without requiring privileged file symlinks. These changes are pending integrated CI. The configured static build directory must remain trusted and not be writable by untrusted local processes; this is not a general-purpose public file server or a guarantee against concurrent filesystem mutation. No new service has been deployed.

## HTTPS startup credential isolation

The CLI refuses configured certificate or private-key files whose resolved path lies inside the canonical static build directory. The files must exist and be regular files, outside that directory; the check precedes starting the listener. Regression coverage includes a sibling directory with a shared name prefix, a directory alias, and a file in the served root. The HTTPS integration fixture now stores disposable TLS credentials outside its public build directory. Keep the build directory free of all secrets, private backups, copied or hard-linked keys, and untrusted writes. This does not replace a hosting security review. No production or hosted-service deployment is included. Integrated CI required.

## Shared-room command delivery follow-up

LAN and configured HTTPS clients now retry an uncertain command delivery once using the original identifier, action and revision. The authority checks its existing receipt before the current revision, preventing a second application when the original reply was lost. A structured server rejection is not retried; leaving the room prevents another attempt; after two uncertain deliveries the client retains its existing unconfirmed-command notice and refresh behavior. Five focused tests cover committed and uncommitted lost responses, rejection, bounded retries and closing. The independent-profile LAN browser test forwards a legal move, drops its successful reply, and checks that the retry uses the same command and the host retains a single move after reload. No offline command queue, server restart recovery, durable room state or host migration is introduced. Integrated CI and physical Wi-Fi acceptance remain required.


## Phase 115 — same-origin upgrade and rollback rehearsal (candidate)

The independent release-rehearsal job in Browser acceptance builds the current candidate and the pinned previous beta `2bd7da263bfb0bf144dd25e6b7167f1d58ac4f13` from their respective lockfiles with cloud features disabled. Both builds are served only on a disposable loopback origin at the intended project path. The test-only switcher changes the served build without clearing site data. Chromium and mobile-sized WebKit exercise actual service-worker installation, waiting update, closing the last old page and reopening at the same address. The footer identifies the expected revision before any subsequent data assertions.

The synthetic fixture includes original game records, repertoire, a fingerprinted engine report, puzzle progress and review events, study sessions, board preferences, and an annotated analysis variation tree. Export and compare before upgrade, after upgrade, after an idempotent restore and a second compatible game, and after rollback. Ignore only the backup creation timestamp and optional checksum when comparing exports. Retain failure traces and evidence as the separate release-rehearsal-results artifact. Tests must pass on the final candidate; the previous beta is rebuilt, not the exact historical deployed artifact. This is a loopback secure-context rehearsal, not a physical HTTPS/iPhone upgrade, production rollback or guarantee for every new-format record.

**Rollback boundary:** The previous beta predates imported PDN records, newer annotated PGN extensions, and later private room authority formats. It cannot necessarily read or faithfully resave data created by all new features. The rehearsal intentionally uses records compatible with both builds. Do not merge a newer backup into an older app if it contains unsupported records. Preserve pre-upgrade and current backups separately; use the current compatible app to recover newer data. Do not overwrite or delete browser data or a durable room-state file to force rollback. A failed rehearsal blocks release pending diagnosis.

### Release operator sequence

1. Freeze the candidate at an exact commit. Verify the main-targeted draft has all six successful workflows, including Windows startup, core/LAN browser suites and the new rehearsal job. Review actual logs and intentional skips, dependency/license evidence, and the [feature audit](feature-audit.md). Do not count absent runs.
2. Preserve the previous main SHA and available published artifact; keep local private backups outside Git. Complete authorized real imports and physical offline, TV, controller, touch and recovery acceptance using the documented test scenarios. Record redacted observations and unresolved limitations. Never clear storage to make a test pass.
3. Decide release scope and obtain explicit approval for the merge/deployment. Keep hosted service and automatic cloud sync disabled. Do not advertise incomplete optional features as finished. A production release is not automatically authorized by development instructions.
4. Only after approval, integrate the reviewed candidate into main without force-pushing; the existing Pages workflow performs its checks and deploys. Confirm the expected build identity, public smoke tests and core workflows from a clean profile; separately check upgrade of a disposable test profile. If critical data loss, illegal moves, permission failures or core regressions appear, stop promotion and review rollback to the compatible artifact/commit with the owner.

At review, the preceding HTTP-backup audit candidate `2675904` passed application validation, security audit, library benchmark, dependency experiment and sync pilot. Browser acceptance 49030010589 remained in progress. The new rehearsal requires integrated CI, and physical acceptance and release authorization remain outstanding.


## Stacked prototype stabilization checkpoint

Observed on candidate `d82269c`, [run 49079438723](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49079438723): preflight passed (653 tests, 2 skipped, 0 type errors, 10 warnings), UX baseline passed, and both Chromium and mobile WebKit release rehearsals passed. The prior candidate `7c6d017` also passed the rehearsal; its browser job was cancelled by superseding commits, not certified. Full browser acceptance on d82269c was running at inspection. Do not infer physical iPhone support from these results.

The expanded rehearsal checks shared v1/v2 records, nonempty v2 profiles, multi-move cards, card review progress and learning completion after rollback and re-upgrade. An old build must not be used to edit records created by unsupported newer features. Preserve the full v2 export before rollback.

### Owner acceptance pass (synthetic local data)

| Scenario | Expected result | Status |
| --- | --- | --- |
| Desktop full, half and narrow windows: Play, Analysis, Cards | Board and essential controls remain usable, context scrolls independently where enabled | Not run on owner hardware |
| iPhone Safari and installed Home Screen | Tap, drag, promotion, notation, offline cold launch and engine work | Not run |
| Two-account and Lichess imports | Correct identity, original game links, repeat imports skip duplicates | Live import not run |
| Personal statistics and report filtering | Correct account/date/quality coverage, group pagination and original-position drill-down | New regression pending |
| Checkers editor, local play, tournament and clock | Legal moves, custom start retained, results persist | Owner acceptance not run |
| Encrypted v2 export and isolated restore | All new collections and progress restored; conflicts keep local; no data cleared | Physical acceptance not run |
| TV spectator and phone controller | Correct role, moves and reconnection, no host secrets shown | New preset acceptance pending |
| Dictation, Bluetooth, PiP | Explicit confirmation, no unintended command, safe stationary test first | Not run |

Keep `prototype/board-workspace` (draft PR 18) based on `feature/english-checkers-pdn` (draft PR 16). No merge into either base or deployment during this checkpoint. After the candidate is frozen, allow the full browser job to finish; frequent incremental commits cancel older runs. Review failures before adding scope, then repeat main-targeted integration checks with explicit approval. Production synchronization remains disabled.

### Large-library follow-up

Statistics renders up to 50 result groups and 25 selected games per page. Group search affects the display only; CSV retains the full filtered breakdown. Engine performance now requests only the selected search budget by report primary keys in batches of 64 eligible games; only games with reports need their full PGNs read for fingerprint verification (16 at a time). Cancel and budget/library changes invalidate in-progress verification without changing data. This avoids loading unrelated reports and all budgets together, but still retains verified reports for the selected budget and does not guarantee constant memory. No new database schema or measured speed claim. Added browser regressions for group search, budget changes and disconnected navigation to recent local-first routes. Latest candidate verification pending.


## December 13 scale and controller checkpoint

PR 20 at dfe0d46, run 49083216358, passed the CPU benchmark and both opt-in browser scale suites (2 tests per browser). At 50,000 synthetic records:

| Operation | Desktop Chromium | Mobile WebKit emulation |
| --- | ---: | ---: |
| My Games reload | 956 ms | 1481 ms |
| Replay 200-ply game | 147 ms | 177 ms |
| Statistics load | 2384 ms | 2670 ms |
| Opponent grouping (50k groups) | 51 ms | 143 ms |
| Search and select one group | 72 ms | 212 ms |
| Export all groups CSV | 127 ms | 244 ms |
| Initial 40-ply Stockfish analysis | 5052 ms | 6503 ms |
| Cached report reopen | 125 ms | 284 ms |

Assertions confirmed all records/groups and CSV rows, with 50 rendered groups per page. These are synthetic GitHub runner observations, not physical phone measurements, real account downloads, or full-history engine search. PR 20 still targets an earlier PR 19 commit; repeat scale tests on the integrated final candidate.

PR 19 candidate 4c2cd1d passed preflight (653 tests, 2 skipped, 0 errors, 10 warnings), UX baseline and both release rehearsals. Full split browser jobs were still running at inspection. Subsequent controller changes distinguish speech/command feedback from wake-lock status, expose stale/rejected room move commands to the remote input, and explicitly label the room activity select. Added LAN acceptance across independent phone/TV browser profiles with role-preserving links, move synchronization and controller reload. These corrections and tests remain unverified; subsequent commits supersede earlier runs. Physical-device testing and full core/LAN acceptance remain release gates. No merge or deployment.
