# Phase 114 — feature coverage audit (12 December 2026)

See the [13 December engineering handover](local-first-handover.md) for the consolidated candidate and subsequent evidence. Earlier results apply only to their recorded revisions.

Reviewed the candidate through de86c0d and its subsequent secure-context backup fix against the project requirements. This is an implementation/evidence inventory, not a declaration of completed product acceptance. The local-first release, optional hosted room service and automatic synchronization are different scopes.

| Requirement | Implemented path and evidence | Remaining boundary |
| --- | --- | --- |
| Entire available Chess.com and Lichess history | My Games, incremental checkpoints, stable IDs, rescan, PGN import, source/account filters; [import design](sync.md) and synthetic benchmark | Real account full-history and incremental comparison; unavailable/deleted source records cannot be recovered |
| Patterns from personal games | Insights / bulk analysis, personal explorer, personal puzzles, dashboard and review events | Representative large personal library acceptance and usefulness of generated training |
| Targeted openings, hints and replay | Opening catalogue, trainer, repertoire, recovery drafts and prepared lines; [personal library](personal-trainer.md) | Verify requested Scotch, Alapin, Caro-Kann and QGD-style lines and trainer recovery in real use |
| Familiar analysis interactions | Analysis tree, notation, keyboard navigation, click/drag and position annotations; [interaction audit](analysis-workspaces.md) | Exact Chess.com interaction parity not claimed; physical touch, keyboard and alternate display checks |
| PGN/FEN and Lichess handoff | Analysis import/export, branches, selected position, portable historical review | Live external study handoff and third-party interoperability |
| English checkers | Local and LAN play, PDN import/export, replay, draw agreement and review | Physical play and external PDN verification; no remote historical checkers study or checkers-specific voice/gamepad acceptance |
| Distance use (mounted phone, couch, TV) | Distance controls, keyboard, standard gamepad and explicit voice confirmation; [physical acceptance](offline-pwa.md) | Actual remote/gamepad, audio/PiP and stationary mounted-phone trials; microphone needs appropriate secure context; no claim of safe operation during exercise |
| TV plus phone controllers | Shared Rooms, QR seat invitations, editor/presenter/spectator, independent guest profiles, bot, private guesses and study proposals; [shared rooms](shared-tv-rooms.md) | Physical trusted Wi-Fi, actual TV browser or HDMI, screen layout, physical voice/device compatibility |
| Consecutive shared training | Host-only queue, prepared repertoire and recorded tactical continuation; temporary exercise positions | Individual branching solutions, hints, group aggregates and durable queues remain open |
| Review on TV | Portable main-line game and annotated workspace transfer, phone navigation | Remote library browsing, successive game switching and checkers review in one room remain open |
| Competitive room recovery | Local checkpoint, explicit private state directory, room receipts, preserved seats and paused Fischer clock restart | Casual clock only; manual flag ruling, no delay/staged controls, physical restart/ACL/power-loss acceptance; no durable bot/study authority or host migration |
| Cross-device data | Backup/restore, checksums, optional AES-GCM, preview and journal rollback | Real upgrade/rollback and device testing; separate browser origins, no automatic full-library sync |
| Account synchronization | Isolated repertoire pilot, exact inspection, scoped locks and conflict resolution | Other records, durable sessions, hosted privacy/security/retention and full automatic sync; production stays disabled |
| Local setup | Node 24, npm room:start with explicit LAN/persistence, Windows smoke test | Not a standalone installer, no firewall changes or public hosting |
| Offline installation | Static precache, engine, manifest, disconnected-origin browser scenarios | Physical iPhone/Home Screen/airplane mode, intermittent WebKit behavior, OS storage pressure and upgrade; plain LAN HTTP lacks secure-context features |

## Concrete finding: HTTP LAN export

The LAN host saves completed games using stable room IDs and local storage, but Web Crypto subtle is not generally available on an ordinary HTTP private-network address. Previously Backup always tried to compute a SHA-256 checksum, which could prevent exporting these saved records. A clearly labelled plain JSON backup without checksum is now available only with explicit consent on such an origin. Checksummed import and encrypted backup operations still fail closed if the required capability is absent. Bulk report fingerprinting uses the same guarded SHA-256 helper; there is no weakened fingerprint fallback. No new dependency or schema change. Import the plain file on a trusted secure-context library; origin-specific storage does not move just by opening localhost or HTTPS. Keep plain files private. The added browser fixture simulates missing Web Crypto; physical LAN acceptance remains necessary.

## Exact evidence available at review

- Candidate 630d9a6: all six workflows passed, including simulated sync pilot.
- Candidate 9b8d6d7: application, audits, dependency experiment, benchmark and simulated sync passed; browser run 49029026380 pending at inspection.
- Candidate de86c0d: [Validate app 49029254677](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49029254677) passed both Linux validation and Windows launcher smoke. 98 test files passed, 2 skipped; Svelte check zero errors/warnings. Security, benchmark, major dependency experiment and simulated sync passed. [Browser acceptance 49029254571](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49029254571) pending at inspection.
- The new HTTP backup changes require their own integrated workflow results. No physical, live personal-account, hosted sync or production smoke result was obtained in this audit.

## Acceptance decision

Prioritize data integrity, legal moves, role enforcement, live authorized imports, offline use and actual physical controller acceptance before promoting a release. Record the exact candidate and device evidence in [release acceptance](release-acceptance.md). Keep the draft main-targeted PR open, preserve backups and do not deploy until approved. Partial optional features must be described as such; no claim of full feature completion.


## December 13 stacked prototype follow-up

Source and test inventory reviewed at `c169341` (draft PR 18). The following supersedes earlier partial coverage descriptions for implemented additions; it does not certify the new features.

| Area | Candidate implementation | Remaining acceptance or limitation |
| --- | --- | --- |
| P03/P06–P08 | Custom chess/checkers roots, profiles, historical assignment, match series, tournament standings, casual chess clocks and separate physical clock | Result-only recording, private ratings and tournament clock are not implemented; physical use unverified |
| H05–H08/H12 | Rating charts, date comparisons, opening/opponent groups, CSV, verified engine reports, coverage and mistake examples | Real personal histories and large-library performance unverified; no automatic custom report builder |
| C01–C08/T08 | Position card PNG, authored legal sequences, due reviews, portable progress | One authored answer line per card; alternative acceptable branches and native sharing acceptance remain open |
| T07/T04 | Beginner progress, notation exercises, guided demonstrations and opt-in curriculum | Scripted demonstrations, not full guided opponent games; starter examples not comprehensive coverage |
| S04 | Consolidated v2 backup includes cards/profiles/learning, preview and recovery journal | Legacy v1 import supported; full physical transfer, quota/interruption and multi-tab acceptance remain necessary |
| U02/U03/U12/U13 | Context panels, board workspace, role-specific TV/phone presets and shared distance controls | Real iPhone, TV, Bluetooth, PiP, voice, narrow-window behavior not certified |

Candidate `c169341`, [49079973448](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49079973448): preflight passed (653 unit tests, 2 skipped; 0 errors, 10 warnings), UX baseline and both release rehearsals passed; static build passed, core browser suite still running at inspection. Three consecutive candidate rehearsals passed, not proof all intermittent failures are resolved.

Prior cancelled run 49079438723 logged failures for checkers PDN export, agreed draw undo and disconnected play. Source inspection identified outdated navigation into collapsed setup/saved-game controls and a stale Local Play heading. Prepare targeted corrections in `stabilization/browser-regressions`, based exactly on c169341, without pushing further commits to the active PR while its browser suite runs. Also lock Black's tournament player-name field, test both fixed names, and add a synthetic 121-group pagination/search regression. These are candidate corrections, not verified fixes; retain the original failed test evidence. New branch has no integrated CI evidence yet. No production changes, merge or release authorization.


## Regression triage checkpoint

PR 19 candidate c085dd2 passed 653 unit tests, UX baseline and both release rehearsals. Its full browser job was cancelled by subsequent fixes; partial log 49081517492 shows earlier checkers and disconnected-play cases no longer marked failed in the desktop portion, but other core failures remain. Do not infer full pass. Restore scenarios were still clicking a disabled merge button without mandatory preview. They now preview before injection, including the lock-stall scenario, and a new v2 late-quota regression tests rollback of games, players, cards, learning and account edits, then idempotent retry. The restore handler also requires a preview. Added explicit accessible names for existing statistics/player/clock/card/quick-settings controls, updated stale beginner completion assertions and bot saved-game disclosure interaction. These are source-inspected candidate fixes, not confirmed complete.

Full browser acceptance now separates desktop Chromium and mobile WebKit into independent jobs, retains both suites and LAN checks, and uploads separate traces; desktop still publishes the static site artifact. Core actions have a 15-second default timeout, navigation 45 seconds; explicit longer waits remain in place. This avoids repeated 90-second missing-control timeouts consuming the whole 30-minute job. The prior serial run timed out before full evidence. No tests are removed. Latest exact candidate results pending.

PR 20 CPU profile passed at 25k records. Both large browser profiles timed out waiting for the exact Group by label; cached-engine profile passed in each (Chromium 5066/119 ms, WebKit 6425/273 ms initial/cached). PR 20 corrects the selector within the results section and bounds action timeouts while preserving all 50k assertions. No measured 50k result yet. No merge or deployment, no production sync activation.
