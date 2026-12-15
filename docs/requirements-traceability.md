# Integrated candidate traceability · 13 December 2026

> **15 December V1 reconciliation:** [Current V1 feature inventory and acceptance](v1-feature-inventory.md) supersedes this register's historical validation status for release decisions. Original product IDs and earlier evidence are retained.

[Approved direction](functional-specification.md) · [Original requirements and provenance](product-requirements.md) · [Integration evidence](assignment-02.md) · [Release gates](release-acceptance.md) · [Physical checklist](physical-acceptance.md)

This register updates the earlier source audit for draft #21. Each product ID maps to the acceptance row that supplies its implementation, files, automation, physical gate and dependencies. Extra rows cover work outside those journeys. Use the narrower product status where a scenario spans multiple requirements.

- **V** = implemented and verified in the stated automated scope. **U** = implemented but unverified end to end. **P** = partially implemented. **M** = missing. **D** = deliberately deferred, including exclusions that must stay off.
- **0** blocks safe release or data integrity, **1** is core work or supported acceptance, **2** is subsequent work, **3** is outside the current release. Package numbers indicate ownership. D1–D8 are pending physical or owner checks. A green automated result never closes one of them.
- Route names refer to `src/routes/<name>/+page.svelte`. Other module paths are relative to `src/lib`. Test names refer to `browser-tests/specs/*.spec.js`, unit tests beside the module, LAN to `lan-specs/rooms.spec.js` and upgrade to `release-specs/upgrade.spec.js`. A test reference identifies coverage of the named behaviour, not all clauses in the row.

[Current checkpoint and resume instructions](development-status.md)

## Functional specification §§1–14

| ID and requirement | State | Implementation and files | Automation | Physical | Priority · package · remaining work and dependencies |
|---|---|---|---|---|---|
| NAV · §2/4 navigation and Home | P | +layout.svelte, +page.svelte, navigation.ts, local-play/resumable.ts. Home plus seven groups, direct local starts, finder, five recent unfinished games, stale game, match and tournament alerts and explicit draft/drill choices | workspace Home/compact, core menus, navigation and series units | D1 D2 | 1 S1 · verify browser Back beyond the explicit library return. Do not guess among conflicts |
| AC01 · §5 chess bot to rematch | V | play, engine/uci.ts, personal-history/storage.ts. Setup, bot, legal play, local save, result links and rematch | core fresh Home to Stockfish, completed game and rematch, pwa engine | D2 D5 | 1 S2 · repeat the automated bot journey on a physical phone |
| AC02 · §5 English checkers | V | play, local-play/checkers.ts, personal-history/pdn.ts, checkers-review. Forced chains, result, undo and replay | checkers, core PDN duplicate/export, pwa reload | D2 D5 | 1 S2 · confirm physical touch capture and independent PDN reader |
| AC03 · §3 full/split/narrow | P | board/workspace-fit.css, analysis, play, my-games, review, repertoire and endgames. Shared sizing, contextual panels, bounded desktop tools and narrow replay focus | workspace resize, narrow setup/results and review history, Train at full/half/quarter/mobile, UX snapshots | D1 D2 | 1 S1 · verify actual full, half and quarter desktop and 360-pixel phone at 100% zoom |
| AC04 · §3 board interaction | V | board/Board.svelte, preferences.ts, ScoreSheet.svelte. Drag, tap, orientation, exterior coordinates, reduced motion and notation | core coordinates, promotion, notation, workspace piece containment | D1 D2 | 1 S1 · actual gestures, drag across boundary, labels and screen reader |
| AC05 · §6 Scotch source and independent study | V | my-games, personal-history/view.ts, analysis, analysis/tree.ts and workspace-storage.ts. Load exact ply, branch independently, save note, return via local ID and original side, with Back and Forward state | core Scotch 4.Nxd4 and position notes, study round trips | D3 | 1 S2 · verify native return and source fidelity on private records, recheck return when a different tab changes the library |
| AC06 · §6 Analysis continuity | V | analysis, editor, analysis/draft-storage.ts, board/editor.ts. Panel state, bounded history restoration, independent engine, legal editor handoff | core panel, rail, editor and recovery tests | D1 D3 | 1 S1 · visually approve on actual split display, preserve current proportions |
| AC07 · §7 opening learning | P | train, openings, repertoire, trainer/trainer.svelte.ts, repertoire/BranchPractice.svelte. Hints, catalogue, recall, study, separate exploration, branch and live Train recovery, assistance and guarded drill replacement | core practice handoff, hinted recall, London and Caro-Kann recovery and interrupted reply | D5 | 1 S4 · physical training and interruption follow-through |
| AC08 · §7 personal puzzle | V | personal-puzzles, personal-puzzles/alternatives.ts, events.ts, schedule.ts, draft.ts. Grading, alternate validation, scheduling and confirmation before replacing a paused puzzle | core alternate mate, interrupted IndexedDB save, reveal and distinct review events, puzzle units | D5 | 1 S4 · physical practice and alternate engine evaluation on target devices |
| AC09 · §7 novice learning | V | learn, guided-learning, lessons/learning.ts, backup/journal.ts. Legal lessons, guided replies and notation, committed progress only | core beginner and guided, workspace delayed lock, lessons units | D5 | 1 S4 · observe a new learner and flipped-board exercise |
| AC10 · §9 import and rescan | U | my-games, accounts, personal-history/importers.ts and checkpoints.ts. Public feeds, file ingest and resumable batches | imports provider fixtures, core duplicate import, pwa offline file | D4 | 1 S3 · authorized live pagination, interruption and reconciliation required |
| AC11 · §8 populations | P | statistics, personal-explorer/index.ts, statistics/model.ts, bulk-analysis/verified.ts. Own-account ambiguity excluded, known results, separate rating series and explicit local play modes | personal-explorer and statistics units, account-switch CSV and unknown results | D4 | 0 S3 · confirm real populations and provider speed/bot provenance, verify source-specific mode metadata before classifying imported games |
| AC12 · §8 evidence and CSV | P | statistics, personal-history/view.ts and statistics/EnginePerformance.svelte. Game links, exact before/after engine evidence with FEN validation, coverage gaps, group pagination and scoped CSV | core 121 opponents and unknown outcomes, scale, engine-metrics units | D4 | 1 S3 · extend exact-ply evidence to remaining metrics and reconcile private exports |
| AC13 · §8/9 scale | V | personal-history/library.ts and storage.ts, statistics. Indexed summaries, paged presentation, full export | personal-history/library-benchmark.test.ts and scale at 1k–50k | D4 | 1 S3 · repeat hardware storage and memory profiling. Synthetic timing only |
| AC14 · §10 position cards | P | board/PositionCard.svelte, position-card.ts, card-collection.ts, cards. Contextual local Play and Train, separate question/answer PNGs, legal alternate lines, collection and review | core selected Train ply, Play PNG separation and alternate practice, Scotch preview and saved cards, card and consolidated backup units | D3 | 1 S2 · native Messages and remaining authorized training context parity |
| AC15 · §5.2 friends and series | P | players, clock, play, players/series.ts, personal-history/storage.ts. Profiles, recorded results, alternation, transaction guards | core fixed match, aborted round retry, clock, profile links and series units | D5 | 0 S5 · retain old WebKit failure, capture input/receipt on recurrence, verify standings on real devices |
| AC16 · §5.2 round robin | V | tournaments, players/tournament.ts, play. Plans, byes, fixtures, locked pairing and standings | tournament and backup/merge-plan units including 3/4 player re-merge, core one-record pairing and double transfer between profiles | D5 D7 | 1 S5 · physical odd/even roster completion and concurrent setup checks |
| AC17 · §11 TV pairing | U | rooms, rooms/InviteQR.svelte, view-mode.ts, protocol.ts. Host, presenter, controller and spectator | LAN independent profiles, QR and role tests | D6 | 1 S6 · Windows host, actual TV and distinct phones |
| AC18 · §11 shared study | V | rooms/PrivateVariation.svelte, shared-exercise.ts, shared-review.ts. Private proposals, reveal, queues and original study | LAN guesses, puzzle visibility, proposal, presenter and queue | D6 | 1 S6 · verify privacy from spectator display and seat changes |
| AC19 · §11 reconnect | V | rooms/transport.ts, game-checkpoint.ts, study-recovery.ts. Receipts and confirmed checkpoints | LAN lost response, reload and resumed room | D6 | 0 S6 · hardware network loss, stale command and old invite checks |
| AC20 · §11 distance | U | board/DistanceControls.svelte, KeepAwake.svelte, gamepad-input.ts, voice-command.ts. Gated input and confirmation | distance, board input units, LAN phone | D6 | 1 S6 · physical pads, voice permissions, wake and external PiP coexistence |
| AC21 · §12 offline | U | src/service-worker.ts, +layout.svelte, settings, my-games. Installed assets, connectivity status, offline import guidance and local-play/resumable.ts save receipt | pwa manifest/disconnection and missing-index injection, workspace connectivity | D2 | 0 S7 · actual iPhone cold starts, storage eviction and updates |
| AC22 · §13 restore safety | V | backup, backup/merge-plan.ts, encryption.ts, journal.ts. Preview, merge, rollback, coordinated writes, differing game counts and competition conflict validation | restore including duplicate round rejection, core backup, workspace lock and aborted transaction | D7 | 0 S7 · repeat on constrained device and verify private backup externally |
| AC23 · §13 upgrade | U | src/service-worker.ts, backup/model.ts, backup/file.ts. Version validation and same-origin build replacement | upgrade, backup units | D7 D8 | 0 S7 · record exact rollback artifact and limitations for newer data |
| AC24 · §6/9/13 transfer | P | analysis/study.ts, pgn.ts, personal-history/pdn.ts, editor, my-games. Supported annotated import/export and legal starts | study, checkers, core import and editor | D3 D4 | 1 S3 · independent interoperability and optional authorized study transfer. Disclose unsupported annotations |
| AC25 · §2/3/12 accessibility | P | +layout.svelte, src/app.css, board/Board.svelte, preferences.ts. Escape, focus, touch targets and motion preference | core navigation and coordinates, workspace compact and enlarged review notation, distance | D1 D2 | 1 S1 · manual contrast, keyboard order, enlarged text, all critical target sizes |
| AC26 · §13–16 release | P | .github/workflows, release-acceptance.md, local-first-handover.md. Single integration draft | validation, browser, audit, dependency experiment, simulated sync and both benchmark workflows | D8 | 0 S8 · require all gates on exact reviewed revision, D1–D7, license review and explicit approval |

## Product register crosswalk

Each reference inherits the source, verification and pending physical column above. Pairs such as AC15/16 use both rows. The original priority and origin remain in the product register. D items are priority 3 with no release test or physical obligation unless separately approved. For M there is no direct implementation or automated coverage. Its reference identifies the integration dependency. M and optional follow-ups are priority 2.

| ID | Requirement | State | Evidence and dependency | Additional boundary |
|---|---|---|---|---|
| P01 | Offline standard chess vs computer and same-device two-player; choose side and strength, save and resume | V | AC01 | — |
| P02 | Offline English checkers, computer/local games, legal mandatory captures, draw offers/claims, undo, replay | V | AC02 | — |
| P03 | Game results, legal resign/draw/undo actions, replay and review; configurable starting positions | V | AC01 | — |
| P04 | Legal PGN/PDN import/export and replay including supported custom starts and variations | P | AC24 | — |
| P05 | Comfortable casual play with friends; separate guest/player perspectives | V | AC15 | — |
| P06 | Persistent local friend profiles, identity matching and head-to-head history; no mandatory friend account | V | AC15 | — |
| P07 | Physical game recording with moves; optional result-only recording and standalone clock | U | AC15 | — |
| P08 | Friendly match series, round-robin, standings, colour alternation, optional private ratings separate from provider ratings | P | AC15/16 | Round robin and series exist. Private ratings remain optional. |
| P09 | Casual timed shared games, clear clock/pause/reconnect semantics | U | AC19 | — |
| P10 | Public matchmaking, social network, public ratings/chat and competitive assistance for external live games | D | AC26 | Excluded assistance and public services stay out of scope. |
| H01 | Import entire available Chess.com history for two or more identities and Lichess; incremental updates, rescan, interruption/retry | U | AC10 | — |
| H02 | Preserve provider links, source/account identity, original records, dates, legal moves, deduplication and provenance | V | AC10 | — |
| H03 | Import PGN and FEN where applicable, preserve original game and export annotated PGN; optional Lichess study handoff | P | AC24 | — |
| H04 | Filter/compare accounts separately or together, time control, colour, period, opponent, source and game type | P | AC12 | — |
| H05 | Statistics is a long-term first-class experience, not a training-only dashboard; lifetime records and trends | P | AC11 | — |
| H06 | Wins/draws/losses, rating history/peak, volume, openings, results by colour/time control; click through to supporting games | V | AC12 | — |
| H07 | Repeated decision mistakes, opening gaps, move quality and game-phase trends across history; actionable drills | P | AC08/12 | — |
| H08 | Comparable analysis settings/engine versions, sample sizes, missing coverage, no unverified accuracy or causal claims | P | AC11 | — |
| H09 | Separate human/bot, provider rating populations, chess/checkers and training; handle games between selected identities without duplicate scoring | P | AC11 | — |
| H10 | Friends/head-to-head, recreational history and physical game results without requiring a complete scoresheet | V | AC15 | — |
| H11 | Session/time-of-day, streaks, conversion/defence, clock pressure where available, milestones and yearly reports | P | AC12 | Observed milestones and date comparison exist. Clock-pressure and annual reports lack complete evidence. |
| H12 | CSV/Excel-ready data export, custom reports, saved filters, period comparisons and optional PDF summaries | P | AC12 | Search export and period comparisons exist. Persisted custom reports and PDF await approval. |
| H13 | Collections, tags, favourites, archived records and bookmarks; no duplicate originals | V | AC10/22 | Library, saved-game Review and Analysis actions. Isolated per-game metadata and version 2 backup extension. Verified synthetic archive, search, exact bookmarks, bulk restoration and repeated merge. D4/D7 pending. See [organization data contract](game-organization.md). |
| H14 | Exact-position/transposition and advanced material/pawn-structure searches; reference game database | P | AC07 | Position keys in personal-explorer/index.ts cover transpositions. Material and pawn queries remain outside current scope. |
| H15 | Automatic Chess.com login/account switching | D | AC10 | Excluded. Public username import only. |
| A01 | Chess.com-like board interaction: drag/tap, arrows, marks, flip, keyboard navigation, visible history | V | AC04 | — |
| A02 | Analyze any permitted historical or custom position, explore and compare legal variations, retain original game | V | AC05 | — |
| A03 | Current opening name, public and personal continuation frequencies, repertoire answers and engine lines in same workspace | V | AC06 | — |
| A04 | Local Stockfish, selectable lines, review key mistakes, show evaluation graph and alternative moves | V | AC06 | — |
| A05 | Save studies/position notes, per-move annotations, annotated PGN/FEN transfer and recover interrupted work | V | AC05/24 | — |
| A06 | Direct handoff between analysis, opening practice, historical review and bot play; retain selected position and legal history where known | P | AC05/07 | — |
| A07 | Clear distinction between public frequency, engine quality, preferred repertoire and personal results | V | AC06 | — |
| A08 | Personal notebook/linked concepts, compare positions, verified tactical explanations and endgame tablebases | P | AC06 | Workspace notes exist. Linked notebook and tablebase integration remain outside core scope. |
| A09 | Optional human-like opponents, deeper engine adapters, master database and richer searches | D | AC06 | Defer adapters and external databases. |
| A10 | Lichess-inspired standard chess board editor: place, move and remove pieces, flip, set side/rights/counters, FEN transfer, basic legal-position checks and non-destructive analysis handoff; future position-card integration | V | AC06 | — |
| T01 | Extend upstream realistic opening trainer, more named openings/variations, select multiple openings; support both sides and refutations | V | AC07 | — |
| T02 | Hints, reveal, undo/backtrack, retry, continue beyond theory instead of forced end | V | AC07 | — |
| T03 | Show preceding moves; explore alternative moves and return to drill without losing attempt | P | AC07 | — |
| T04 | Personal repertoire, prepare responses, use real games to prioritize coverage and weaknesses | V | AC07 | — |
| T05 | Personal mistake-derived exercises; compare repeated errors across history | P | AC08 | — |
| T06 | Allow legitimate alternate solutions; distinguish exact recall, assisted rehearsal and objective chess quality | P | AC08 | — |
| T07 | Endgame, notation, coordinates, fundamentals and visualization practice appropriate to player level | P | AC09 | Endgame and notation are available. Additional visualization drills need separate review. |
| T08 | Spaced repetition, daily practice, progress and learning metrics; keep optional as user becomes recreational | P | AC08 | — |
| T09 | Retain exploratory study and training as different states; never count revealed answers as independent success | P | AC07 | — |
| T10 | Beginner-first guided course accessible from Home/Train: no assumed chess knowledge or notation, plain age-neutral instructions, setup/goal/turns/piece moves/check/checkmate/draws, legal interactive practice and optional deeper rules, first-game handoff in a few minutes at learner's pace | P | AC09 | Beginner lessons exist. Validate novice independence and first game progression. |
| C01 | Contextual Share Position from selected authorized board/ply, not just a puzzle or final position | P | AC14 | Analysis, Review, My Games, Editor, Personal Puzzles, active Train and local chess Play have contextual entry points. Verify remaining authorized training contexts. |
| C02 | Clean PNG with board, readable exterior coordinates, side to move, optional move number and relevant SAN | V | AC14 | — |
| C03 | Rotate so intended player is bottom; default side-to-move for challenge, explicit flip and correct file/rank labels | V | AC14 | — |
| C04 | Copy/save PNG, native iPhone share to Messages where supported; download fallback without requiring recipient app | U | AC14 | — |
| C05 | Legal replay/validation of FEN and preceding history; distinguish composed vs proven-reachable positions; preserve special rights | V | AC14 | — |
| C06 | Cue-card question/front and separately revealable answer/back; allow open-ended discussion and ordinary reference cards | V | AC14 | Browser compares the front PNG before and after entry of answers and verifies distinct answer PNGs. |
| C07 | Optional annotated answer image, legal continuations and multiple acceptable moves; no unverified mate or uniqueness claim | V | AC14 | Chosen branch PNG includes SAN and optional explanation. Legal branching, practice grading and Version 2 backup verified. |
| C08 | Save, organize and review cards, link to original positions, track practice separately from competitive statistics | V | AC14 | — |
| C09 | Printable cards, Anki export and interactive position-only link; no hidden solution or private data leakage | D | AC14 | Print automation and Anki deferred. No general interactive card URL commitment. |
| C10 | Preview what is shared, no future moves or identity/engine spoilers by default; no unauthorized room data | V | AC14 | — |
| U01 | Chess.com primary visual benchmark, retain current board/pieces, no copied proprietary code/art | U | AC03 | — |
| U02 | No accidental scrolling off board; stable viewport and independently bounded context panels | P | AC03 | — |
| U03 | Settings hidden during active play, setup/active/results separate; related controls grouped | P | AC03 | — |
| U04 | Clear typography hierarchy for title, status, instructions, notation, labels and feedback | P | AC03 | — |
| U05 | Traditional White/Black numbered scoresheet, clickable moves where allowed; readable larger/exterior coordinates | V | AC04 | — |
| U06 | Familiar navigation; simple common tasks; no permanent panel of unrelated configuration | P | NAV | — |
| U07 | Shared board workspace and consistent controls across play, analysis, review, train and checkers | P | AC03 | — |
| U08 | First launch without account/tutorial requirement; clear resume and recovery; discoverability without clutter | P | NAV | — |
| U09 | Keyboard/touch, accessible labels, sufficient contrast, no global zoom disable; optional focus mode | P | AC25 | — |
| U10 | iPhone Safari and installed offline PWA, portrait/landscape, keyboard/safe areas, interrupt/resume | U | AC21 | — |
| U11 | Mounted phone, YouTube PiP coexistence, large controls; optional voice/dictation and supported gamepad/remote | U | AC20 | — |
| U12 | TV board plus phone controller for bot/local multiplayer, analysis and opening experimentation | U | AC17 | — |
| U13 | Separate host/player/presenter/spectator permissions and hidden answers, reconnect without stale moves | V | AC18/19 | — |
| U14 | Group teaching, private guesses, advanced queues, durable room checkpoint recovery | P | AC18/19 | Queues and checkpoints exist. Verify durable restart boundaries. |
| U15 | Electronic-board support, native packaging, global search/command palette and advanced workspace profiles | D | AC26 | Finder exists. Native packaging, electronics and advanced profiles deferred. |
| U16 | First-class desktop full-screen, 50/50 split and narrow side-by-side split-window play/study/puzzles at normal browser zoom: all 64 squares, edge coordinates and immediate task controls visible together whenever practical, sized to both usable viewport height and width, no horizontal clipping behind scrollbar or chrome, compact navigation and reachable essential actions; preserve state during resizing | P | AC03 | — |
| S01 | Build from upstream open-source foundation; retain attribution/GPL obligations; evaluate compatible components before reinventing | U | AC26 | Review GPL attribution and asset distribution for the final artifact. |
| S02 | Local-first core, no required cloud account; preserve existing SvelteKit/TypeScript/Chessground/chess.js/Stockfish unless evidence warrants change | V | AC21 | — |
| S03 | Immutable originals, stable IDs, explicit edits, legal rules/authority, idempotent committed progress and safe migrations | V | AC05/22 | — |
| S04 | Validated backup/restore, error/retry/recovery and offline readiness; no false guarantee of browser storage persistence | U | AC21/22 | — |
| S05 | Separate device preferences, activity configuration and authoritative session; origins have separate storage | P | AC06/21 | Device preferences and sessions are separate in several routes. Audit per-mode overrides and origin changes. |
| S06 | Trusted local LAN only for plain HTTP; no credentials/history in Git; no production sync or external service activation without review | U | AC17 | — |
| S07 | Existing deep links and backup compatibility preserved until tested; no destructive migration or force push | V | AC23 | — |
| S08 | Functional, visual, accessibility, device, live-service and end-to-end acceptance; CI alone not sufficient | P | AC26 | — |
| S09 | Optional automatic full-library cloud sync, hosted multiplayer, native/hardware expansion only after separate scope/security review | D | AC26 | Keep #15 independent. Hosted services need separate authorization, security and recovery review. |
| S10 | Keep draft release unmerged and undeployed until explicit release approval and verified exact candidate | V | AC26 | Draft only. Do not merge or deploy. |
