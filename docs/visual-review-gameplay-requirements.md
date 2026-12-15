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

## Objective 03 — preliminary source review (not screenshot-validated)

Inspected `src/routes/play/+page.svelte`, `src/lib/local-play/CheckersBoard.svelte`, `src/lib/local-play/checkers.ts` and the checkers browser tests. Current baseline has English-checkers move generation, compulsory captures, multi-jump continuation, promotion, draw offers/claims, PDN and custom positions, local persistence and a computer opponent. Preserve these behaviours rather than replacing the rule engine.

- P1: Checkers currently lacks the chess player strips around the board. Reuse their structure for Black/White identities, active turn and avatar association, but no chess clocks for untimed checkers.
- P1: Reuse the shared stable board workspace, game setup, local contacts and recovery controls across chess and checkers. Hide chess-only settings and irrelevant game actions in checkers. Current advanced setup exposes a chess FEN section even when checkers is selected.
- P1: During a required jump, clearly highlight only legal destinations, announce capture required/continue jumping, and prevent game management or result actions from accidentally truncating a partial turn. Review whether interrupted multi-jump recovery should restore the partial interaction or restart the last complete turn; preserve completed turns in either case. This is an acceptance requirement, not an observed data-loss defect.
- P2: Add compact PDN move scoresheet and turn history for checkers. The current active-game scoresheet is chess-only; checkers has a recorded-turn count and separate review page. Keep live state distinct from reviewed positions.
- P2: Make draw offer/accept/decline and finish actions consistent, indicate who must respond, retain existing rule-specific claims and confirmation, and keep completed-game actions and rematches predictable.
- P2: Retain current board aesthetic; make numbering optional and legible, and verify board sizing and selected/captured/king states on both phones.
- P3: Checkers bot difficulty remains distinct from chess ratings/styles; reuse the configuration interaction but do not invent ratings or coaching capabilities.

Visual findings remain provisional until the four-layout artifact is available. The QA script checks the custom-root turn-count suffix, intermediate and final mandatory-jump states, and a fresh rematch; no production source changes here.
