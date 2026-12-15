# Mobile beta acceptance kit — Phase 5I

**Prepared, not executed. Release HOLD.** No deployed preview or physical-device pass is claimed. Existing owner installation is out of scope. Use this only once an isolated origin has separate approval and serves the intended candidate, with sync disabled. Do not sign into real accounts. Do not remove existing Home Screen icons, clear site data, or downgrade the owner's current app.

## Test files

Download the raw files (not the GitHub HTML page) to Files on iPhone/iPad:

- [mobile-chess.pgn](fixtures/mobile-chess.pgn): five synthetic records, including annotated Scotch, repetition, black-side loss, unfinished QGD and custom promotion.
- [mobile-checkers.pdn](fixtures/mobile-checkers.pdn): two legal synthetic records, one multi-jump and one custom White-to-move king position.
- [Mobile run log](fixtures/mobile-results.csv): duplicate locally per device/build. Do not commit personal screenshots, backups, device identifiers or credentials.

On a fresh disposable test origin, import PGN via My Games, then PDN. Expect 5 new chess records and 2 new checkers records. Repeat both files: 0 new and 5/2 duplicate skips respectively. For FixtureA, the imported chess population has 4 records including 1 unfinished, 3 completed, W/D/L 1/1/1, win rate 33.33% and score 50%. Select the appropriate named PGN population (or enter FixtureA for the PGN opening summary); never add FixtureA as a live provider account. The fifth chess record is unrelated. These counts apply before creating extra test games. Export originals and compare tag/notation content, not download whitespace. Tests validate fixtures through the app parsers; they do not certify the physical UI.

## Run order

Record exact served SHA, origin, device model (no serial), OS/browser, Safari versus installed PWA, CSS viewport, orientation and time. Use a fresh log for each environment. Mark PASS, FAIL, BLOCKED or NOT RUN; attach only sanitized evidence. Repeat critical journeys in Safari and separately in the installed PWA; run portrait and landscape on iPhone, portrait/landscape and split view on iPad. Separate records created in each environment, do not assume browser/standalone share storage.

| ID | Journey | Expected result |
|---|---|---|
| M01 | Open approved isolated HTTPS origin; check footer/build and offline files ready. Add to Home Screen with a distinct test name. | Exact intended SHA, no sync activity, no production data. |
| M02 | Import both fixtures and repeat. Review annotated Scotch, full repeating line, promotion and custom checkers start. | Counts as above; legal replay, duplicate-free, original records intact. |
| M03 | Play local chess e4; save; close/background; reopen. Play checkers 9-13 and save. | Correct move history and one record per game; no accidental new game. |
| M04 | Start timed chess computer game paused, select a synthetic profile, start/pause clock, save, reopen. | Correct side/identity; paused saved clock values; no bot reply while paused. |
| M05 | Analyse Scotch, explore variation, practise from displayed position, request hint, undo, return to source. | Correct position/history; no unwanted loss of ordinary training progress. |
| M06 | Enable simplified navigation, find hidden tools via All tools, restore full menu. | No deletion or lost shortcuts; settings persist. |
| M07 | Rotate during active board; split view on iPad; try tap/drag, zoom 200%, keyboard and VoiceOver. | Square board, reachable controls, readable labels, no horizontal clipping; record actual board dimensions. |
| M08 | Export plain and encrypted backup to Files outside origin; inspect preview and merge twice into a separate disposable profile. Test wrong password. | Counts/IDs, records, clock, preferences and saved study preserved; no duplicate or wrong-password write. Active same-tab checkpoints are excluded. |
| M09 | With offline files ready and saved e4/checkers, enable airplane mode, disable Wi-Fi if needed, force-close and reopen. Repeat five times; record each. | Correct build, exact saved moves, no duplicates. |
| M10 | While disconnected load an opening book, run Stockfish, navigate Cards, Guided learning, Checkers editor, Curriculum and Backup. Repeat five times; compare no-engine control separately. | All routes available, no internal navigation failure. |
| M11 | Reconnect and check updates; preserve an external backup; rehearse pinned old → candidate → old → candidate on an isolated origin only with approved builds. | Correct version each launch; compare original records and timed-clock metadata. Older version must not edit/import newer timed bot data. |
| M12 | Test position card export and native share only to an approved controlled destination; cancel and return. | No identity leakage or spoilers; app returns correctly. |

## Stop conditions and evidence

Stop and record a blocker for data loss, incorrect save acknowledgement, duplicate records, stale version, unexpected network/sync access or privacy exposure. Keep the untouched external backup; do not troubleshoot by deleting the owner's storage. Screen-reader/physical usability, real account history, large-library benchmarking and license review remain separate requirements. This kit does not authorize hosting or weaken the [release gate](v1-release-gate.md). See [physical acceptance](physical-acceptance.md) and [WebKit investigation](webkit-investigation.md).

## Before a physical session

All tests remain NOT RUN until actual evidence. The latest completed 9f6b9c0 baseline passed preflight (849 units, two optional skips), storage 20/20 and saved-move offline 5/5. Full regression failed: Trainer Back to live locator ambiguous (both browsers), repeated restore reports mismatch (both browsers), simplified navigation link count (mobile) and minimum board/control geometry assertion (mobile). Offline engine/navigation 2/5 and WebKit old-build footer failure remain. Those failures require triage and exact-head revalidation; no physical sign-off can replace them.
