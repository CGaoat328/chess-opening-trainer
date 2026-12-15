# Gameplay usability review — shared requirements

Status: Objective 01 user review complete; Objective 02 assistant review and user design references recorded; Objective 03 capture pending verification. No application UI implementation in this QA branch.

## P1 — shared gameplay foundation
- Preserve current board, piece themes, and board settings appearance. Chess.com is the primary interaction reference; prefer applicable Lichess open-source code subject to license and asset checks.
- Stable board workspace on full and half desktop widths; compact navigation, independently scrolling side panel, anchored actions. On mobile prioritize complete board, players and clocks, avoiding unnecessary scrolling.
- One meaningful game confirmation; never require reselecting defaults. Keep chess/checkers, computer/local/record modes clear.
- Player identity, colour assignment, avatar appearance and board orientation are separate. Default local profile, alias matching with explicit confirmation, guest names, add/edit contacts without leaving setup, random and swap colours.
- Shared chess time-control selector: recent, pinned, bullet/blitz/rapid/classical, untimed, more and custom increments/multi-period controls. Verify classifications before implementation; checkers remains untimed unless separately requested.
- Guard unfinished games: resume, save as draft and start another, explicit discard only. Preserve exact state, player IDs, moves, clocks and rules. No data loss; cover both chess and checkers.
- Mobile touch controls and entire board visibility; no wrapping of Untimed, no horizontal overflow.

## P2 — supporting interactions
- Small settings gear; reuse existing settings appearance and controls, popup with live preview, save/cancel and persisted preferences. No game interruption.
- Compact contextual actions: flip, focus, clock pause when timed, legal draw claim/offer, resignation with confirmation; rules restrict assistance.
- Opening bar with name, opening detail and explorer links carrying exact current position; only in modes that permit assistance.
- Simple completed result, rematch then optional swap, history outside primary setup flow.

## P3 — experimental
- Dependable default bot. Experimental personalities and coaching flagged beta; adaptive difficulty changes only between games. Assistance ratings where appropriate.

## Acceptance and review process
- Assistant inspects actual screenshots and metrics before asking user to review meaningful choices. Keep all technical evidence; curated essential screens are default, not a substitute for functional tests.
- Four simulated layouts: 1920x1080, 960x1080, 390x844, 440x956; physical iPhone checks separately.
- Separate implementation branches, before/after captures, regression and offline/recovery checks; no production rollout without approval.
- Objective 03 results must be incorporated before shared gameplay implementation. No unsupported claim of passed screenshots or complete user approval.
