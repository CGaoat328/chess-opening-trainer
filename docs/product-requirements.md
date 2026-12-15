# Product requirements — owner review register

> **13 December · Assignment 02** — [Draft #21 and implementation evidence](assignment-02.md) update the earlier baseline below. Follow the [functional specification](functional-specification.md), [requirements matrix](requirements-traceability.md) and [pending device checks](physical-acceptance.md). Release approval remains open.

Status: **draft for product-owner review**, 2026-12-12. Not an approved scope expansion, release decision, or statement of completed implementation. Technical reference: `4dfd9b53959e51ce3a1e9e37b9d5d34587b1daa1`. This register consolidates the earlier conversation-based requirements review (A–I), subsequent recreational/statistics direction and position-card request; it does not purport to be a verbatim transcript or complete account of every past conversation. Keep private usernames, actual games, ratings and personal records out of this public repository.

## Product direction

A local-first personal chess and English checkers companion that remains useful as a player improves: comfortable recreational play, analysis, lifetime statistics, training, friendly games and shareable chess position cards. Chess.com is the primary visual/interaction reference; retain the existing board and piece assets and extend the upstream opening trainer rather than recreate its functionality. Simplicity in ordinary use, sophistication when requested.

The proposed release priorities below are review aids, not owner approvals. **E** essential core, **I** important, **O** optional, **D** defer, **X** withdrawn/excluded. Source **U** explicit user direction as reconstructed from discussion, **P** assistant proposal not yet accepted, **S** safeguard/established engineering constraint. Evidence **C** candidate functionality documented or source-inspected (not necessarily accepted), **Partial** some foundation, **New** no verified implementation, **Constraint** invariant or boundary. Every row is open for owner review except X (withdrawn) and safeguards that cannot be relaxed without separate safety/architecture review. Owner may reply with IDs and decisions (keep, revise, defer, remove); no need to approve individual technical details unless meaningful.

## 1. Play, recreation and friends

| ID | Requirement | Source | Suggested priority | Evidence |
| --- | --- | --- | --- | --- |
| P01 | Offline standard chess vs computer and same-device two-player; choose side and strength, save and resume | U | E | C |
| P02 | Offline English checkers, computer/local games, legal mandatory captures, draw offers/claims, undo, replay | U | E | C |
| P03 | Game results, legal resign/draw/undo actions, replay and review; configurable starting positions | U | E | Partial |
| P04 | Legal PGN/PDN import/export and replay including supported custom starts and variations | U | E | C |
| P05 | Comfortable casual play with friends; separate guest/player perspectives | U | E | Partial |
| P06 | Persistent local friend profiles, identity matching and head-to-head history; no mandatory friend account | P, supports U | I | Partial |
| P07 | Physical game recording with moves; optional result-only recording and standalone clock | P, supports U | I | Partial |
| P08 | Friendly match series, round-robin, standings, colour alternation, optional private ratings separate from provider ratings | P | O | New |
| P09 | Casual timed shared games, clear clock/pause/reconnect semantics | P | I | C |
| P10 | Public matchmaking, social network, public ratings/chat and competitive assistance for external live games | P/S | X | Out of scope |

## 2. History and statistics

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| H01 | Import entire available Chess.com history for two or more identities and Lichess; incremental updates, rescan, interruption/retry | U | E | C; real imports pending |
| H02 | Preserve provider links, source/account identity, original records, dates, legal moves, deduplication and provenance | U/S | E | C |
| H03 | Import PGN and FEN where applicable, preserve original game and export annotated PGN; optional Lichess study handoff | U | E | Partial |
| H04 | Filter/compare accounts separately or together, time control, colour, period, opponent, source and game type | U | E | C |
| H05 | Statistics is a long-term first-class experience, not a training-only dashboard; lifetime records and trends | U | E | Partial |
| H06 | Wins/draws/losses, rating history/peak, volume, openings, results by colour/time control; click through to supporting games | U/P | E | Partial |
| H07 | Repeated decision mistakes, opening gaps, move quality and game-phase trends across history; actionable drills | U | E | C; real-data usefulness pending |
| H08 | Comparable analysis settings/engine versions, sample sizes, missing coverage, no unverified accuracy or causal claims | S | E | Partial |
| H09 | Separate human/bot, provider rating populations, chess/checkers and training; handle games between selected identities without duplicate scoring | S | E | C |
| H10 | Friends/head-to-head, recreational history and physical game results without requiring a complete scoresheet | U/P | I | Partial |
| H11 | Session/time-of-day, streaks, conversion/defence, clock pressure where available, milestones and yearly reports | P | I | Partial |
| H12 | CSV/Excel-ready data export, custom reports, saved filters, period comparisons and optional PDF summaries | P | I | New |
| H13 | Collections, tags, favourites, archived records and bookmarks; no duplicate originals | P | I | Partial |
| H14 | Exact-position/transposition and advanced material/pawn-structure searches; reference game database | P | O | Partial |
| H15 | Automatic Chess.com login/account switching | U withdrawn | X | Excluded |

## 3. Analysis and study

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| A01 | Chess.com-like board interaction: drag/tap, arrows, marks, flip, keyboard navigation, visible history | U | E | C |
| A02 | Analyze any permitted historical or custom position, explore and compare legal variations, retain original game | U | E | C |
| A03 | Current opening name, public and personal continuation frequencies, repertoire answers and engine lines in same workspace | U | E | Partial |
| A04 | Local Stockfish, selectable lines, review key mistakes, show evaluation graph and alternative moves | U/P | E | C |
| A05 | Save studies/position notes, per-move annotations, annotated PGN/FEN transfer and recover interrupted work | U | E | C |
| A06 | Direct handoff between analysis, opening practice, historical review and bot play; retain selected position and legal history where known | U | E | Partial |
| A07 | Clear distinction between public frequency, engine quality, preferred repertoire and personal results | S | E | Partial |
| A08 | Personal notebook/linked concepts, compare positions, verified tactical explanations and endgame tablebases | P | I | Partial |
| A09 | Optional human-like opponents, deeper engine adapters, master database and richer searches | P | O | New |
| A10 | Lichess-inspired standard chess board editor: place, move and remove pieces, flip, set side/rights/counters, FEN transfer, basic legal-position checks and non-destructive analysis handoff; future position-card integration | U | E | Partial; prototype added |

## 4. Training and learning

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| T01 | Extend upstream realistic opening trainer, more named openings/variations, select multiple openings; support both sides and refutations | U | E | Partial |
| T02 | Hints, reveal, undo/backtrack, retry, continue beyond theory instead of forced end | U | E | C |
| T03 | Show preceding moves; explore alternative moves and return to drill without losing attempt | U | E | Partial |
| T04 | Personal repertoire, prepare responses, use real games to prioritize coverage and weaknesses | U | E | C |
| T05 | Personal mistake-derived exercises; compare repeated errors across history | U | E | C |
| T06 | Allow legitimate alternate solutions; distinguish exact recall, assisted rehearsal and objective chess quality | U/S | E | Partial |
| T07 | Endgame, notation, coordinates, fundamentals and visualization practice appropriate to player level | U/P | I | Partial |
| T08 | Spaced repetition, daily practice, progress and learning metrics; keep optional as user becomes recreational | P, supports U | I | C |
| T09 | Retain exploratory study and training as different states; never count revealed answers as independent success | S | E | C |
| T10 | Beginner-first guided course accessible from Home/Train: no assumed chess knowledge or notation, plain age-neutral instructions, setup/goal/turns/piece moves/check/checkmate/draws, legal interactive practice and optional deeper rules, first-game handoff in a few minutes at learner's pace | U | E | Partial; prototype expanded |

## 5. Chess position cards

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| C01 | Contextual Share Position from selected authorized board/ply, not just a puzzle or final position | U | E | Partial (links/PGN) |
| C02 | Clean PNG with board, readable exterior coordinates, side to move, optional move number and relevant SAN | U | E | New |
| C03 | Rotate so intended player is bottom; default side-to-move for challenge, explicit flip and correct file/rank labels | U | E | New |
| C04 | Copy/save PNG, native iPhone share to Messages where supported; download fallback without requiring recipient app | U | E | New |
| C05 | Legal replay/validation of FEN and preceding history; distinguish composed vs proven-reachable positions; preserve special rights | U/S | E | Partial |
| C06 | Cue-card question/front and separately revealable answer/back; allow open-ended discussion and ordinary reference cards | U/P | E | New |
| C07 | Optional annotated answer image, legal continuations and multiple acceptable moves; no unverified mate or uniqueness claim | P/S | I | New |
| C08 | Save, organize and review cards, link to original positions, track practice separately from competitive statistics | P | I | New |
| C09 | Printable cards, Anki export and interactive position-only link; no hidden solution or private data leakage | P | O | Partial |
| C10 | Preview what is shared, no future moves or identity/engine spoilers by default; no unauthorized room data | S | E | New |

See [position card design](product-ux.md#position-cards-and-puzzle-image-sharing--user-requested-requirement-planned) for detailed rendering, rights and device checks.

## 6. Experience and devices

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| U01 | Chess.com primary visual benchmark, retain current board/pieces, no copied proprietary code/art | U/S | E | Partial |
| U02 | No accidental scrolling off board; stable viewport and independently bounded context panels | U | E | Partial |
| U03 | Settings hidden during active play, setup/active/results separate; related controls grouped | U | E | Partial |
| U04 | Clear typography hierarchy for title, status, instructions, notation, labels and feedback | U | E | Partial |
| U05 | Traditional White/Black numbered scoresheet, clickable moves where allowed; readable larger/exterior coordinates | U | E | Partial |
| U06 | Familiar navigation; simple common tasks; no permanent panel of unrelated configuration | U | E | Partial |
| U07 | Shared board workspace and consistent controls across play, analysis, review, train and checkers | P, supports U | E | Partial |
| U08 | First launch without account/tutorial requirement; clear resume and recovery; discoverability without clutter | P/S | I | Partial |
| U09 | Keyboard/touch, accessible labels, sufficient contrast, no global zoom disable; optional focus mode | U/S | E | Partial |
| U10 | iPhone Safari and installed offline PWA, portrait/landscape, keyboard/safe areas, interrupt/resume | U | E | C; physical pending |
| U11 | Mounted phone, YouTube PiP coexistence, large controls; optional voice/dictation and supported gamepad/remote | U | I | C; physical pending |
| U12 | TV board plus phone controller for bot/local multiplayer, analysis and opening experimentation | U | I | C; broader physical pending |
| U13 | Separate host/player/presenter/spectator permissions and hidden answers, reconnect without stale moves | S | E if rooms used | C |
| U14 | Group teaching, private guesses, advanced queues, durable room checkpoint recovery | P | O | Partial |
| U15 | Electronic-board support, native packaging, global search/command palette and advanced workspace profiles | P | D | New |
| U16 | First-class desktop full-screen, 50/50 split and narrow side-by-side split-window play/study/puzzles at normal browser zoom: all 64 squares, edge coordinates and immediate task controls visible together whenever practical, sized to both usable viewport height and width, no horizontal clipping behind scrollbar or chrome, compact navigation and reachable essential actions; preserve state during resizing | U | E | Partial |

## 7. Engineering and data constraints

| ID | Requirement | Source | Priority | Evidence |
| --- | --- | --- | --- | --- |
| S01 | Build from upstream open-source foundation; retain attribution/GPL obligations; evaluate compatible components before reinventing | U/S | E | C |
| S02 | Local-first core, no required cloud account; preserve existing SvelteKit/TypeScript/Chessground/chess.js/Stockfish unless evidence warrants change | S | E | C |
| S03 | Immutable originals, stable IDs, explicit edits, legal rules/authority, idempotent committed progress and safe migrations | S | E | C |
| S04 | Validated backup/restore, error/retry/recovery and offline readiness; no false guarantee of browser storage persistence | S | E | Partial |
| S05 | Separate device preferences, activity configuration and authoritative session; origins have separate storage | S | E | Partial |
| S06 | Trusted local LAN only for plain HTTP; no credentials/history in Git; no production sync or external service activation without review | S | E | Constraint |
| S07 | Existing deep links and backup compatibility preserved until tested; no destructive migration or force push | S | E | Constraint |
| S08 | Functional, visual, accessibility, device, live-service and end-to-end acceptance; CI alone not sufficient | S | E | Constraint |
| S09 | Optional automatic full-library cloud sync, hosted multiplayer, native/hardware expansion only after separate scope/security review | P | D | Partial |
| S10 | Keep draft release unmerged and undeployed until explicit release approval and verified exact candidate | S | E | Constraint |

## Owner review summary

Review decisions that most affect product direction first: H05 (statistics first-class), P06–P09/H10 (friends and physical play), C01–C10 (cue cards), T07–T08 (learning prominence), U12–U14 (TV scope), H12 (reports), S09 (sync). User-stated direction is a strong signal, but priority and release grouping are still proposed. Record changes here with date, decision and rationale. Do not convert every optional idea to a coding task.

Suggested core slice: play → save → review same game/ply → analyze → create/share question card → inspect updated statistics. See [workflow and acceptance plan](workflow-acceptance.md) and [foundation audit](foundation-audit.md). Existing feature docs remain technical evidence, not a competing source of product scope.


## Prior-conversation reconciliation · 14 December 2026

This is a recommended prioritization, not acceptance of every past proposal or a new release authorization. Existing requirement IDs, evidence and safeguards remain authoritative. Mobile recreational/community and desktop serious/competitive priorities are owner direction; see [workspace usability](workspace-usability.md).

| Treatment | Earlier requirements / ideas | Rationale |
| --- | --- | --- |
| Deliver and validate first | P01–P05, H01–H09, A01–A07, T01–T06, U01–U10/U16, S01–S08 | Reliable everyday workflows, stable board, original records and usable analysis/training. Avoid replacing existing implementations. |
| Prioritize private sync as separate service gate | H01–H04, S09 (library, reports, progression; import refresh) | Owner now wants to import and analyze once across devices. Preserve account-free offline local play; no extra recurring cost without approval; no production enablement before privacy, conflict, backup and live acceptance. |
| Integrate recreational and private community | P06–P09/H10, local player aliases, online public identities, chess-piece avatars, private family coaching | One player identity with explicitly linked aliases; guest play first, no public social network. Private access requires consent and appropriate protections. |
| Refine premium-equivalent analytics | H05–H12 and separate PR #36 | First reconcile verified coverage and actionable statistics. Preserve comeback/lost advantage evidence, opening/tactics/endgame breakdowns. Original explained brilliant-candidate rubric only; no proprietary classifier or paywall copying. CSV first, elaborate reports later. |
| Integrate focused training and share cards | T01–T10, C01–C08/C10, Show Theory-style explanation in training only | Guided study, exact recall and free exploration remain distinct. Share selected legal positions, turn/orientation, answer separately; native share when supported, PNG fallback. |
| Keep desktop competitive and mobile convenient | U01–U10/U16, physical recording/clock, existing round-robin/matches | Desktop full screen, split-window board stability and keyboard navigation; mobile quick starts and social play. Rules selected by activity, no assistance in unassisted games. Sanctioned FIDE use only as permitted by organizer/rules, not certified. |
| Optional after core release | U11–U14, distance, voice, TV/phone controller, gamepad, PiP coexistence, private group guesses | Preserve existing prototypes behind preferences; test real devices later. Do not force them into primary navigation. |
| Defer pending demonstrated need | H14, A08–A09 deeper engines and reference databases, C09 Anki/printing, U15 native apps/electronic boards/command palette, extra tournament formats, elaborate profile images, advanced reports, rush/battle modes | No broad new services, duplicated tools or large downloads simply for feature parity. Select compatible components only after license and cost review. |
| Excluded or withdrawn | H15 automatic Chess.com login/account switching; P10 public matchmaking/social network and external live assistance; mandatory cloud login | Keep public history import and explicit authorized handoffs, private community and local-first operation. |

Open-source benchmark candidates from earlier discussion: TheoryChess-style theory visibility, OpenChessTrainer drill mechanics, Chess.PracticeTap/OpeningTrainer interaction ideas, OpeningTree-style personal history, Lichess and En Croissant workspace patterns, Listudy repetition and Maia-style opponent research. These are inspiration/evaluation candidates, not authorization to copy code or add dependencies. Preserve upstream and third-party license obligations.

Recommended order: validate current gameplay and Home changes; consolidate navigation and existing feature workspaces; core library import/analysis and private sync pilot; premium-equivalent statistics and personal coaching; private recreational community and desktop tournament polish; optional hardware and specialized features last. Do not start a new numbered phase merely to accumulate features.


## Cross-project and external review supplement

Earlier owner preferences recovered: normal 100% zoom, full/half/quarter desktop board fit, tablet support, visible White/Black/Either setup choices, playing-side avatar colors, remembered configuration, independent optional feature controls (voice, controller, beginner teaching), recoverable work, explicit installed build/diagnostics. Existing feature registry source currently covers voice and controller only. Expand gradually with independent data-preserving preferences, activity capability checks, dependency rules and paused background work. Core local play, record recovery and fair-play constraints cannot be disabled. No automatic cloud activity simply because a visibility toggle is enabled.

Transferable methods (proposals, not new mandatory modules): MotorLog's local backup, CSV export and mapped import preview; garage inventory's stable IDs, alias/variant confirmation, review queues and incremental updates; archive's immutable originals, provenance, dedupe and correction queues; autocomplete's exact-match dismissal, keyboard interaction and fewer steps; staged deployment, diagnostics and clear support/reproduction evidence across projects. No unrelated project data belongs in chess storage or test artifacts.

Additional external reference checks (2026-12-14; public documentation, not hands-on testing):
- Scid vs. PC: https://scidvspc.sourceforge.net/doc/Searches.htm and https://scidvspc.sourceforge.net/doc/progref.html — position/material/header search, filtered export and duplicate review. Adopt the search/filter workflow before considering larger databases.
- Lichess API and opening explorer: https://lichess-org.github.io/api/ and https://github.com/lichess-org/lila-openingexplorer — bounded queries and theme taxonomy; no mirror of huge remote indexes or indiscriminate requests.
- Clono: https://clono.no/ and https://handbook.fide.com/chapter/E012023 — dedicated electronic scoresheet and separation from assistance. Our app is not certified; official electronic scoresheet use requires the prescribed FIDE-certified tool. Preparation, personal records and allowed practice are distinct.
- Ponziani Swiss: https://guentherc.github.io/PonzianiSwiss/ and https://github.com/echecsjs/tournament — candidate architecture for pairing, round state and tiebreaks. Verify current rules, implementation/license and test fixtures before adopting; no assumption of certification.
- https://github.com/Alexisko/chess-openings — reference candidate for FSRS, game departures and repertoire practice; compare existing scheduler and import coverage before changing algorithms.

Additional acceptance audits: feature toggle lifecycle (including reload/offline and data preservation); route reachability and keyboard/touch journeys; competitive assistance leakage through alternate routes/handoffs; original import provenance and explicit review of ambiguous identities; performance under simultaneous engine/clock/import activity; two-device conflicts and owner isolation; backup/update/rollback; release source/artifact identity; third-party licenses; separate physical Safari/Home Screen, desktop split and tablet acceptance. Do not label these as completed audits until actual evidence exists.

PR #42 app-equivalent head afe2e3b: beta preflight 49428703478 succeeded; full regression 49428703599 shards 1–3 passed, shard 4 retained one mobile WebKit failure (disconnected book/Stockfish then navigation to Play: connection terminated unexpectedly, timeout). Saved-game test helper correction passed targeted and affected full shards. Offline root cause is unresolved; preserve the failure and investigate separately without weakening actual offline acceptance. PR #43 preflight is still running at the time of this review. No runtime changes or deployment in this supplement.
