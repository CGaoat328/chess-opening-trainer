# OpenChessTrainer — Functional product specification

**Version:** 1.0 · December 13, 2026  
**Repository:** `CGaoat328/chess-opening-trainer`  
**Status:** Overall functional design direction accepted by the owner in chat. Detailed control placement, defaults and work-package sequencing below are proposed implementation decisions; validate against the existing implementation and owner feedback. This is a product specification, not evidence that features have shipped or that release is authorized.

## 1. Product intent and scope

OpenChessTrainer is a local-first personal chess and English checkers companion: play recreationally, study positions, learn from zero, train openings and tactics, track lifetime performance, record physical games, share position cards and use a television with independent controllers. It should remain useful when a player stops pursuing rating improvement. No account or internet connection is required for ordinary local activities after offline resources are ready.

**Primary design principle:** simple during ordinary use, sophisticated when requested. Retain the existing board, piece assets and refined Analysis workspace proportions. Use Chess.com as an interaction reference and Lichess as a study/editor reference, not as a source of proprietary assets. Preserve the upstream OpenChessTrainer and its existing rules, engine, storage, training and room services. Do not rewrite solely to achieve a new interface.

### Scope priorities

| Level | Scope |
| --- | --- |
| Core | Local chess/checkers, saved games, analysis, opening and puzzle training, beginner learning, personal history, statistics, position cards, reliable backup and offline PWA, consistent desktop/mobile workspace |
| Important supported extensions | Friends, physical game recording and clock, match series, round-robin tournaments, trusted-LAN TV and phone controllers, distance practice, keyboard/gamepad and optional voice |
| Separate service release | Automatic cloud synchronization, hosted rooms and any external service deployment |
| Deferred | Native apps, electronic board integrations, public matchmaking/social network, advanced tournament formats, extensive reference databases, Anki/print automation, advanced engine adapters |
| Excluded | Automatic Chess.com login/account switching; assistance for external live competitive games; mandatory cloud login |

The existing draft branches already contain many of these features. Treat each requirement as a verification or implementation task only after checking whether it exists. Do not duplicate a component or claim feature completion based on this document.

## 2. Navigation and information architecture

### Main destinations

| Destination | Main purpose | Secondary entries |
| --- | --- | --- |
| Home | Resume or start a useful activity | Recent work, optional daily practice, searchable tool directory |
| Play | Recreational chess/checkers | Bots, local multiplayer, physical games, friends, matches, tournaments, clock |
| Analysis | Explore a position | Opening explorer, engine, board editor, notes, study, variation tools |
| Train | Learn and practice | Opening trainer, repertoire, puzzles, endgames, position cards, lessons, daily plans |
| Statistics | Understand historical performance | Results, ratings, openings, mistakes, opponents, progress, reports |
| Library | Find and manage personal material | Games, studies, repertoire, cards, collections, import/export |
| Connect | Pair screens and inputs | TV, controllers, rooms, invitations, presentation settings |
| Settings | Global preferences and maintenance | Board, engine, audio, devices, accounts, storage, backup, offline, diagnostics |

Desktop: compact main navigation; narrow desktop and phone: one accessible menu and short current-page label. Connect and Settings are secondary but reachable from any page. No permanent 18-item navigation bar. Existing route URLs and deep links must keep working; route consolidation is a presentation decision, not permission to delete destinations or records. Provide contextual links, breadcrumbs or a back action where useful; avoid duplicating the same management view in multiple sections. Searchable tool directory remains an escape hatch.

### State and navigation rules

- Resizing, opening a menu, switching a context tab, or toggling board preferences must not reset a game, selected ply, analysis tree, exercise, room or save operation.
- Navigation away from a task preserves committed work and supported recovery checkpoints. If unsaved changes cannot be recovered, explain the risk and offer save, stay or explicit discard. Do not trap users on ordinary pages.
- Opening independent Analysis from a game or exercise must not mutate that source. A return action restores the original task and position where supported; if stale, explain rather than substituting a new position.
- Browser Back/Forward, deep links and reload must have defined behaviour. Do not fabricate history from a FEN. Any imported prefix must be legal and agree with the displayed position.
- No required tutorial, account or onboarding questionnaire on first launch. Show a short first-use explanation and immediate task entry. Persist only relevant preferences.

## 3. Shared board workspace

### 3.1 Layout contract

Use one shared geometry and interaction contract across Play, Analysis, Review, opening trainer, repertoire drills, puzzles, cards and learning; adapt checkers and room displays to their rules and permissions. Do not force every route to use an identical controller or a single giant component.

| Region | Always available when relevant | Behaviour |
| --- | --- | --- |
| Compact header | Current activity, menu/back, connection/offline status if meaningful | Does not grow with routine feedback |
| Upper board strip | Top-side player, colour, clock or activity prompt | Aligned with board; long names truncate with accessible full text |
| Board group | All playable squares, chosen coordinates, optional evaluation rail | Square board, no horizontal clipping, no obscured playable squares |
| Lower board strip | Bottom-side player/turn, clock or prompt | Changes orientation correctly |
| Immediate action row | Task-specific navigation, hint, undo or flip | Remains adjacent; no unrelated settings |
| Context region | Moves, explorer, engine, exercise, feedback, game actions | Bounded independent scrolling when space permits; tabs preserve state |
| Secondary tools | Configuration, library, export, diagnostics | Disclosure, temporary drawer, dialog or separate management view |

Size the complete board group by the smaller of usable height and usable width after accounting for header, controls, padding, safe areas, coordinate gutters, optional evaluation rail and actual scrollbar width. On roomy displays use the approved Analysis reference arrangement; target context width roughly 45–65% of board width, constrained by readable controls. This ratio is guidance, not a fixed pixel rule. At intermediate widths use side-by-side when both board and panel remain usable; otherwise stack. Centre the complete group when stacked. Never use browser zoom changes, global overflow hiding or clipping to pretend the board fits.

Board stays stable when a move is played, a long scoresheet grows, a hint appears, the engine refreshes, a player changes or a save message is displayed. Reserve bounded space for ordinary feedback; long detail belongs in context. Very short screens and enlarged accessibility text may require scrolling; preserve reachability rather than shrinking controls to unusable sizes. On mobile, touching or dragging the board must not accidentally scroll the document, while surrounding content remains normally scrollable. Focus mode is optional and has a clear exit.

### 3.2 Visual hierarchy and board interaction

- Title, opening name, player names, turn/result, instruction, notation, primary action, secondary labels and passive status must look distinguishable. Use weight, spacing, contrast and clear grouping rather than color alone. No wall of identical text.
- Retain existing palette/piece selection. Provide standard, enlarged, exterior and hidden coordinates; correct orientation in all modes. Larger notation remains independent of coordinates. Traditional numbered White/Black scoresheet for chess; use checkers notation appropriate to its rules.
- Drag and click/tap moves; highlight selected squares, legal destinations if enabled, last move, check, promotion choices. Analysis supports deliberate arrows and square marks; do not create annotation gestures that accidentally play a move.
- Keyboard and remote navigation must respect focus, editable inputs and activity permissions. Do not globally intercept typing or browser shortcuts. Previous/next moves, jump to start/end, flip and undo are distinct. Historical browsing never changes live board authority without an explicit permitted action.
- Error and saving states stay visible until resolved. A save retry must reuse the intended stable record ID rather than create a duplicate. A completed game is not presented as saved before persistence succeeds.
- Use accessible button names, visible focus, meaningful labels, contrast, text alternatives and reduced-motion preferences. Aim for at least 44 CSS px primary touch targets where practical. Do not disable zoom. Use no color-only distinction between engine, repertoire or public recommendations.

### 3.3 Responsive acceptance matrix

| Environment | Required demonstration |
| --- | --- |
| 1920×1080 and 1366×768 desktop | Entire board, player strips and immediate controls fit at normal zoom when practical; context scrolls independently |
| 50/50 desktop, e.g. 683–960 CSS px usable width | Proportional board and panel or graceful stacking; no horizontal clipping |
| Narrow desktop, 320/360/400/440/480/600 CSS px | All eight files and ranks, coordinate gutters and immediate controls reachable; test classic scrollbar and mouse/keyboard |
| iPhone portrait/landscape | Safe areas, tap/drag, promotion, menus, on-screen keyboard, dynamic viewport, no board-originated scroll |
| iPad/tablet | Adaptive rather than fixed phone layout |
| TV/HDMI | Readable at distance, board-first; host administration hidden from spectator display |
| Mounted phone/distance mode | Large intentional controls and clear confirmation; test stationary before exercise use |

For each, test both orientations, exterior coordinates, evaluation rail on/off, long player/opening names, long move list, feedback, setup disclosure, mid-game resize, short height and zoom/accessibility fallback. Test actual device dimensions; the above are test fixtures, not assumed owner screen sizes.

## 4. Home

**Purpose:** launch the next task quickly, not display every feature at once.

Default empty state: Play chess, Play checkers, Analysis board, Solve puzzles, Practice openings, Learn chess; compact links to Library and Statistics; no fake counters or fabricated history. Populated state: offer the most relevant resumable local game, study or practice session, with type and status; show other recent resumables in a secondary list. Do not silently choose between multiple conflicting drafts. Optional due practice and personal activity summaries below primary launchers. Searchable directory finds infrequently used tools. If a prior task is unavailable, show why and allow a fresh task. If offline, distinguish local activities from unavailable network imports/public data.

**Done when:** an account-free first launch can reach chess, checkers, analysis or learning directly; a returning user can resume a saved task without hunting through settings; no mandatory training dashboard.

## 5. Play

### 5.1 Setup, active, completed

| State | Primary visible controls | Secondary controls |
| --- | --- | --- |
| Setup | Chess/checkers, opponent or recording mode, side, difficulty if bot, start/resume | Player identity, clock if supported, starting position, room connection, advanced options |
| Active | Board, players, turn/clock, scoresheet, permitted undo/draw/resign, flip | Quick board settings, distance mode, export, saved games, configuration for next game |
| Save pending/failed | Exact game and visible save status; retry if failed | No silent destructive transition; preserve current game |
| Completed | Result/termination, confirmed saved state, Review, Rematch, New game | Analyze position, export, card, applicable match/tournament next fixture |

Start options: local bot, same-device two-player, trusted-LAN game, physical-board recording, match or tournament. Show only parameters applicable to that mode. Continue saved game separately from New game. A new game from an active unfinished one must explicitly save/retain it or obtain discard confirmation where recovery is unavailable. Game settings that affect active legality or timing cannot change silently mid-game. Device appearance can change anytime.

Resign is a confirmed legal result, cancels outstanding bot responses and saves the actual termination. Draw offer/accept/decline and draw claims follow the game/mode's implemented rules. Undo has mode-specific permissions; local bot may undo a pair as appropriate, shared players cannot overwrite opponent state. Clock actions are displayed only if supported. Do not invent FIDE-complete timing or automated adjudication where existing implementation is explicitly casual. Rematch uses a new game ID; original remains immutable. Offer colour swap where available. In finished games, browsing/review must not reopen competitive moves.

### 5.2 Friends, physical play and events

Keep management separate from the active board. Guest play without an account; persistent friend profiles are optional, use stable IDs and distinguish similarly named players. Historical identity assignment must be explicit and reversible where supported, without changing original source evidence or locked tournament results. Record a physical game as full moves when available or as an explicitly result-only record; never invent moves. Standalone clock can run independently without creating fake games. Match series have roster, settings, schedule, results, resume and rematch; tournament roster/pairings, byes, locked identities/colours, standings and fixture status remain consistent after reload/backup. Use existing casual round-robin foundation, no assumed Swiss or knockout feature.

**Done when:** local chess/checkers can be started, played, completed, saved, reopened, reviewed and rematched with correct rules and no duplicate records; physical and event results are attributed to the correct players; LAN checkpoint recovery passes independent-profile tests.

## 6. Analysis and review

### 6.1 Workspace

Default board start: standard position, recent study or explicit incoming selection. Display opening name only when justified; distinguish current exact catalogue match from last recognized opening. Show current side/move number in familiar notation, optional engine rail, navigation and context tabs. Suggested tabs:

| Tab | Content | Essential actions |
| --- | --- | --- |
| Moves | Numbered notation, selected node, variation tree | Previous/next, start/end, choose branch, promote/prune with confirmation if destructive |
| Explorer | Named continuations, public and personal game frequency, prepared responses | Open continuation, filter population, open supporting games, prepare move |
| Engine | Stockfish status, eval, principal and alternate lines, optional graph | Start/stop, budget/lines, preview or play line in analysis, hide rail independently |
| Notes | Position/move annotations, marks, personal observations | Edit, save, link repertoire or study; preserve note scope |
| More / Options | Board edit, study, import/export, share, play/practice from position, TV, settings | Contextual actions; no permanent management clutter |

Engine, public popularity, personal results and chosen repertoire are separate evidence types. A frequent move is not necessarily best; a model evaluation is not a guaranteed outcome. Display population/filters, coverage, sample size and analysis budget where relevant. Cached/offline public information should be labelled; no automatic external request without appropriate user intent. Never expose engine help in an active external competitive game or unauthorized room role.

Review opens the original saved game at the requested ply. Original PGN/PDN and result remain intact; independent branches and annotations use study/analysis storage. Distinguish game review report from exploratory analysis and separate source move from alternative. Click the eval graph/notation to navigate exact positions where supported. Return to the original library filters or exercise without losing progress. Checkers review uses its own legal state and notation.

### 6.2 Position editor and transfers

Chess editor: place/move/remove pieces, clear/reset, undo, flip, side to move, castling rights, en passant and move counters; FEN import/export. Incomplete composition is allowed while editing, but validate before analysis/play/export where required. Checkers editor: numbered dark squares, men/kings, turn, erase/clear/reset/undo, flip and supported FEN. Distinguish basic legal-position checks from proven historical reachability. Preserve full legal prefix when known; custom roots start new repetition history. Existing analysis must not be overwritten by a new editor session unless explicitly chosen.

Handoffs use stable game/workspace/position identifiers and validated legal root/prefix when available. No manual copy/paste required for ordinary internal transitions. External annotated PGN/FEN and optional Lichess handoff need actual round-trip tests; unsupported features report limitations instead of silently dropping material.

**Done when:** selecting a past position, exploring branches, saving notes, creating a card and returning to the original game preserves exact FEN, move history, source identity and independent variation state.

## 7. Train and Learn

Train is a launcher for distinct activities, not a forced daily program. Keep opening trainer, repertoire, personal puzzles, endgames, beginner course, saved card practice and daily plans discoverable. Learning and testing are clearly differentiated, not merely different names for identical scoring.

### 7.1 Common exercise lifecycle

1. Choose activity, side, opening(s), collection, difficulty or focus as applicable. Show expected task and whether it is scored.
2. Start at the exact legal position, with preceding moves available where known and no hidden-answer leakage. Show whose turn and objective.
3. Accept a legal attempt, evaluate according to exercise type, and give actionable feedback. Wrong attempts may be retried; do not force resignation. Illegal move feedback must not consume a scored attempt unless the documented metric explicitly says so.
4. Offer hint, reveal, retry, backtrack, next and independent Analysis as applicable. Assistance changes recall/independent-success attribution. Do not count revealed answers as independent success.
5. On completed or abandoned attempt, retain only the appropriate recorded event; stable event IDs prevent duplicated completion on retry or reload. Explain whether progress was saved. Offer next exercise, replay or return to selection.

| Mode | Rules |
| --- | --- |
| Guided study | Show explanations, allow branches and backtrack; exploration not counted as independent recall |
| Exact repertoire recall | Score recall of chosen prepared line; another legal move may be good chess without being the selected answer |
| Multi-branch rehearsal | Accept prepared continuations in supported scope; distinguish unscored exploration from recall |
| Tactical puzzle | Prefer verified alternatives where supported; explain when only a recorded solution is accepted |
| Authored card | Follow author-defined answers; do not claim uniqueness or optimality without evidence |
| Daily plan | Explain recommendation, allow time/focus choice, skip and resume; count actual committed events, not page visits |

Opening practice supports realistic opponent replies, named variations and refutations, multiple-opening selection, both sides, hints, reveal, backtrack and continue beyond theory as supported. Verify starter repertoire: Scotch, Alapin, French and Caro-Kann responses, Scandinavian preparation, Caro-Kann as Black and QGD as Black. Do not equate catalogue naming with complete training-book coverage. Use real history to prioritize repeated deviations and common opponent replies; an uncovered reply is a preparation opportunity, not automatically a mistake. Transposition grouping must preserve valid move histories and avoid double-counting.

### 7.2 Beginner course

No notation knowledge assumed. Plain language, legal interactive board, visible goals, retry, optional hint and progress. Teach setup, turn order, piece movement/capture, check, checkmate, draws, promotion, castling, en passant, notation and simple first-game principles. Separate essential first-game path from optional deeper rules. Provide guided demonstrations and interactive coordinate/SAN exercises, orientation practice and a handoff to a real game. No promise that every learner will master chess in a fixed number of minutes. Test with actual novice learners; no mandatory age data.

**Done when:** a new learner can navigate lessons and begin a legal game; a returning learner can practice an opening or exact personal mistake, explore independently, return and complete once with honest progress attribution.

## 8. Statistics

Statistics is a primary destination for long-term personal and recreational use, separate from training schedules. Default view uses an explicit selected population, with filters persistent within the session and clear reset. Show source, identity, game type, human/bot, side, time control and date range. Distinguish estimated time control, missing data and verified analysis coverage. Empty states show no records, not fabricated 0% skill or rating.

| View | Main content |
| --- | --- |
| Overview | Completed game counts, outcomes, volume, rating history and observed peaks, milestones |
| Performance | Colour, time control, rating band, source/account, time period, comparative results |
| Openings | Frequency, outcomes, move choices, deviations, repertoire gaps, supporting positions |
| Mistakes | Verified report coverage, errors by phase/opening/position/motif, loss and applicable conversion/recovery measures |
| Opponents | Head-to-head, frequency, rating bands, local friends and recreational match history |
| Progress | Distinct training events, matched exercise comparisons, game trends; no causal claim from correlation |
| Reports | Filtered CSV export, reproducible denominators and scope; saved/custom reports later if approved |

### Metric contract

- Completed W/D/L outcomes and unknown/unfinished records are distinguishable. Win rate = wins / completed known outcomes; score rate = (wins + 0.5 × draws) / completed known outcomes. Label denominators. No division by zero or silent missing-data conversion.
- Deduplicate recognized provider identities without deleting original records. A game between two selected own accounts must not become two personal results; follow reconciled population policy and disclose exclusion. Keep anonymous PGN provenance and avoid guessing duplicates solely from identical moves.
- Keep rating populations separate by platform, speed and identity; no averaged cross-platform rating presented as a real rating. Peaks are observed from imported game headers, not a claim about a live profile.
- Separate chess, checkers, bot, recreational human, result-only and training records. Result-only games may count in relevant result populations but not move-based analysis.
- For engine metrics validate report fingerprint/version/budget and original record; show analyzed/unanalyzed/unverified coverage. Exclude book/opponent/ungraded moves where defined. Mixed search settings must remain labelled or separated; no arbitrary mate-to-centipawn conversion. Descriptive small-sample limitations visible.
- Every meaningful aggregate supports a filtered evidence list and an exact game/ply where applicable. Use existing bounded indexing/pagination; no silent export truncation. CSV includes selected scope and appropriate source identifiers, and safely represents untrusted textual data.

**Done when:** synthetic 1k–50k fixture correctness and scale tests pass, actual authorized histories reconcile to source counts and outcomes, filters/drill-downs agree with exports, and the owner finds the reports useful. CI timings are not physical iPhone performance claims.

## 9. Library and imports

Library contains original games, studies, repertoire, cards, notes and collections. Use stable IDs and preserve provenance; collections reference records rather than duplicate originals. Management views allow search/filter, sort, pagination, selection, export and safe deletion/archive where supported. Exact-position search and advanced tags can be added after ordinary retrieval is reliable. Avoid loading thousands of full PGNs into the visible UI simultaneously.

### Game list and record detail

List row: players or opponent, game type, source/account, date, result, opening and speed where known. Unknown values explicitly shown. Filters include account, platform, colour, result, opponent, opening and dates, plus chess/checkers and human/bot where relevant. Selecting a row opens replay/review or a compact detail panel; actions include Analyze, original source link, export, create card and applicable identity/collection management. Original links are external and require online access. Keep filters and selected item on return.

### Import workflow

Choose Chess.com or Lichess public identity, PGN/PDN file, or applicable FEN for analysis. Support two or more Chess.com identities. Show source, scope and progress, new/existing/skipped/invalid counts, actionable errors and retry/resume. Full available history import and incremental refresh must coexist; allow explicit rescan. Validate provider ownership/identity, legal moves and supported variants, preserve original records/dates/source links, and never infer credentials or require external account login. A failed or canceled batch must not advance an uncommitted checkpoint. Partial imports remain visible as such. Retain original legal records and their IDs; avoid silently rewriting historical data. Files and provider results can be malformed/unavailable, and service limits must be respected.

**Done when:** both Chess.com histories and Lichess can be imported with owner authorization, source boundaries/counts verified, interrupted runs resumed, repeated import deduplicated, and filtered plus complete exports verified. PGN/FEN/English PDN interchange is tested with actual external tools/fixtures.

## 10. Position cards

One contextual Create position card action from supported analysis, review, game/editor and training contexts, subject to source permissions. Use the currently selected position, not automatically the final move. Default to challenge side-to-move orientation for a question, current orientation for a diagram; allow explicit flip. Preview the actual generated image with readable exterior coordinates, turn, relevant move number and optional question/preceding SAN. Do not expose future moves, source identity, notes, answers, engine arrows or private room information by default. Terminal positions can be reference diagrams. Distinguish composed positions from verified historical ones.

Card types: reference diagram, open-ended question, authored exercise. Optional answer/back is separate, deliberately selected; legal linear answers use existing practice support. Multiple valid branches are future improvement unless verified. Store card in Library with collection/title/source position where authorized; editing title/collection preserves review history, changing answer invalidates stale exercise progress as appropriate. Practice uses existing scheduling and assistance rules. Native share/copy/save capability checks; download fallback. No recipient app required for PNG. Local rendering by default; no automatic external upload. Print/Anki extensions deferred unless selected.

**Done when:** correct black/white orientation and exact position can be previewed, saved, copied or shared; actual iPhone Messages delivery verified; original position unchanged; front does not leak answer; card/collection and practice progress survive backup/restore.

## 11. Connect, TV and distance use

Connect is a setup and pairing destination; once a room starts, ordinary players and spectators see the activity rather than host administration. Use existing authoritative room and transport architecture. LAN companion remains explicitly started, loopback by default, trusted local network opt-in. Ordinary HTTP LAN may lack secure-context capabilities; explain limitations and never silently downgrade encryption. Hosted HTTPS room pilot is separate and not authorized for production.

### 11.1 Roles and views

| Role | Allowed interface |
| --- | --- |
| Host | Create/close room, issue invitations, configure supported activity, manage permissions, view connection state, explicit reveal/advance in teaching mode |
| Player | Own legal moves and permitted game actions; never opponent actions or host-only configuration |
| Study editor | Authorized navigation and variation proposals/editing; no unrelated administration |
| Presenter/controller | Permitted shared-board navigation or presentation controls; no automatic host privilege |
| Spectator/TV | Read-only display of allowed board, names, clock/turn, notation and released feedback; no hidden answers or private guest submissions |

Phone controller default: compact legal move entry or directional selection, confirm/cancel, current turn and selected move; duplicate board optional. Study controls include previous/next/start/end and variation selection when authorized. A connected controller's capabilities derive from its role, not visual presentation choice. QR invitation clearly identifies intended role, uses existing scoped credentials, and never logs private invite tokens. No trust based on user-supplied player names. Reconnect shows last confirmed revision; controls that require authority remain disabled while disconnected. Replay of uncertain requests uses the same operation ID, and stale actions cannot apply to a newer position. Display confirmed state after reconnect; no optimistic score or move recorded twice.

### 11.2 Supported flows

- TV + one phone: solo bot play or analysis with remote controls.
- TV + two phones: independent local players, optional supported casual clock, result saved once by designated authority.
- Shared study: board navigation, independent proposals, host acceptance, temporary exercise positions and original study recovery.
- Group training: private guesses, authorized hints/reveal, ordered queues and distinct group summaries; not automatically part of personal scored practice. A different legal answer is not necessarily wrong.
- Restart/recovery: distinguish live reconnect, durable supported game checkpoints, manual export and unsupported durable study/bot cases. Never promise universal host migration.

### 11.3 Distance controls

Offer optional large touch controls, keyboard navigation, supported gamepad mapping and typed SAN/UCI/natural-language move entry where implemented. Voice recognition is opt-in, with explicit transcript review/confirmation and cancellation; stale position/revision rejects the move. Never request microphone continuously by default, claim offline speech without verification or send automatic remote actions from ambiguous speech. Spoken feedback and audio have separate controls; wake lock capability checked and released when appropriate. PiP coexistence is a physical acceptance task, not control over YouTube. No promise that interacting with a device while running is safe; validate stationary and allow hands-free/cancel or pause when needed.

**Done when:** real Windows companion + independent iPhone/browser profiles pair, play chess/checkers, run bot/study/TV flows, recover after network interruption, enforce roles, preserve results and display state; actual hardware remote/gamepad, speech and PiP compatibility documented with limitations. Do not infer actual TV support from an emulated viewport.

## 12. Settings, preferences and offline application

| Category | Controls and information |
| --- | --- |
| Board | Palette, pieces, coordinates, default orientation, animation, legal highlights |
| Interaction/display | Click/drag, notation size, optional focus, workspace options, accessibility |
| Engine | Default difficulty, search budget, lines, eval display; activity-specific choices remain contextual |
| Audio and inputs | Sounds, spoken feedback, voice permission, keyboard/remote/gamepad mappings |
| Accounts | Public provider identities, labels, import status; no passwords for Chess.com/Lichess imports |
| Storage and backup | Local records, last successful export/import, preview, restore, recovery and limitations |
| Offline/install | Install instructions by supported browser, cache readiness, update status, retry |
| Connect | LAN/room configuration and secure-context limitations |
| About | Build identity, credits, license, privacy, known limitations, redacted diagnostics |

Quick board settings are also available within board Options and reuse the same normalized preference store. Appearance and hardware preferences are device-local unless a future explicit scope changes them. Separate global preferences, new-game defaults, active session configuration and server authority. Do not persist secrets in backups or user-facing diagnostics.

### 12.1 PWA lifecycle

Initial online load installs/cache-prepares app, bundled opening data, board assets and local engine. Show actual offline readiness, not merely service worker registration. Local supported play/study/training/library functionality works without internet once relevant assets and data are available. Public imports and remote explorer requests explain offline unavailability. Offer retry and reconnect; never erase personal data to repair cache. iPhone installation and Home Screen launch guidance must match supported Safari capabilities, with safe-area layout and resumed activities.

On update, show waiting version and allow user-controlled safe transition after saving work. No forced mid-game activation. Show exact build identity. Cold launch, force-close/reopen, OS termination, airplane mode, network restoration and storage pressure are required physical tests. Browser storage can be cleared or evicted; never guarantee permanent retention. Export private backups regularly.

## 13. Data, transfer, security and release boundaries

### 13.1 Invariants

Preserve immutable originals and stable IDs, separate training events from competition records, validate legal histories, retain engine report provenance, coordinate supported writes across tabs, and never silently replace conflicting records. Keep IndexedDB local-first. Respect browser origin boundaries: LAN HTTP, localhost and production HTTPS may have separate stores. Opening a different origin does not move data automatically.

Backup/restore: use current versioned format and supported older reader. Preview merge actions, conflicts, retained records, unsupported data and counts before commit; revalidate on write. Repeated import must not duplicate records or training progress. Fail closed on checksum, encryption, incompatible record or quota issues where appropriate; retain visible recovery/retry. Explicit plain JSON backup on trusted HTTP only where existing safeguards allow and label unencrypted/no-checksum format. No silent cryptographic downgrade. Include games, studies, repertoire, reports, puzzle/drill history, cards, profiles, learning state and settings according to verified schema coverage; document exclusions rather than claiming all data is backed up. Do not combine independently persisted datasets without loss and migration tests.

### 13.2 Upgrade/rollback

Freeze exact candidate SHA. Preserve previous deployed revision/artifact and private pre-upgrade backups. Exercise service-worker update on same disposable origin, compatible record equality, repeated restore, new-format record handling, rollback and re-upgrade. Old versions may not read newer records; do not force incompatible restore or delete storage to make rollback pass. Test natural worker activation and record actual version before checking data. Test interruption, quota, multi-tab contention and persistent failures. Real iPhone update/recovery required; emulated CI does not certify it. Keep failing traces and intentional skips visible.

### 13.3 Optional cloud and room services

Production cloud sync stays disabled. Existing Supabase pilot is separate from local functionality: owner-scoped authentication, record revisions, outbox, idempotent operations, explicit conflict handling, bounded transfer, retention/quota, account isolation and recovery need separate review before full rollout. No personal game data or backup stored in Git. No public server deployment, schema activation, production synchronization, dependency rewrite or release without explicit authorization. Preserve GPL and third-party licenses; do not copy proprietary assets. Security/role checks are required regardless of interface polish.

## 14. End-to-end acceptance register

Use synthetic data in automated tests and public CI. Real game histories, credentials, private device screenshots and room tokens must remain private. For each case record exact SHA, device/browser/viewport/origin, fixture, expected/actual result, pass/fail/not-run, evidence and remaining issues. Distinguish implemented, automated verified, physically verified and owner accepted.

| ID | Scenario | Required result |
| --- | --- | --- |
| AC01 | Fresh launch → local chess bot → finish → save → review → rematch | No login; legal state, correct result, one record, new rematch ID |
| AC02 | Local English checkers → mandatory capture → undo where allowed → draw → save → PDN replay | Correct rules, original turn history and result; no duplicate |
| AC03 | Game setup/active/results at full, half and narrow desktop | Entire board and immediate controls visible whenever practical, no horizontal clip, stable geometry |
| AC04 | Move by mouse/touch, flip, exterior coordinates, promotion, long notation | Correct legal move/labels; no board-originated scrolling; no lost selected state |
| AC05 | Historical game at 4.Nxd4 in Scotch fixture → independent analysis → branch → save notes → return | Exact legal prefix, source untouched, selected ply/variation retained |
| AC06 | Analysis tab switching, engine/rail toggle, editor handoff, resize | Board and tree stable; no unintended engine move or reset |
| AC07 | Opening selection, hints, backtrack, multi-branch study → independent Analysis → return | Correct continuation, assistance attribution, supported recovery, no forced resign |
| AC08 | Personal puzzle → wrong/alternate move → hint/reveal → reload → completion | Legal validation, fair scoring, stable event ID, no duplicate scheduler progress |
| AC09 | Beginner lessons, guided first game, flipped notation, saved completion | No assumed notation; correct instruction and persistent supported progress |
| AC10 | Public identity import, interrupt, resume, repeat and rescan | Counts and originals reconcile; committed checkpoints only; duplicates avoided |
| AC11 | Combined accounts with own-account matchup, unknown dates/outcomes and bot/checkers | Correct populations/denominators, no double scoring, separate ratings |
| AC12 | Statistics filters, exact evidence drill-down, full and filtered CSV | All selected records represented, no hidden truncation, scope consistent |
| AC13 | Synthetic 1k/5k/10k/25k/50k library scale | Search, pagination, replay, stats, export and bounded storage; record actual performance |
| AC14 | Black-to-move historical card → preview → front/answer PNG → phone share → collection practice | Correct orientation/coordinates/position; no spoilers; actual native share; source intact |
| AC15 | Friend profiles, physical full-move/result-only game, match series | Correct identity attribution, no fabricated moves, resume and standings |
| AC16 | Round-robin with odd/even rosters, locked players/colours, saved result, restore | Pairing uniqueness, byes, scores, no duplicate fixture or result |
| AC17 | Windows LAN + independent phone profiles + TV display | QR pairing, correct permitted moves, board and result sync, hidden admin controls |
| AC18 | Shared study/proposal/group hints/guesses and role restrictions | No unauthorized action or premature answer; preserve underlying study |
| AC19 | Disconnect, lost receipt, reconnect and supported checkpoint restore | Same operation not replayed twice; no stale move; recovery at confirmed state |
| AC20 | Physical phone controller, keyboard, gamepad, voice cancel/confirm, wake lock/PiP | Intentional moves, capability warnings, no claim for untested devices |
| AC21 | iPhone Safari/Home Screen initial load → airplane mode → cold start → play/analyze/save/reopen | Offline assets and engine actually usable; confirmed saves persist |
| AC22 | Backup preview → restore twice → interrupted write/quota/multi-tab recovery | No silent overwrite, duplicate, lost original or false success |
| AC23 | Same-origin old/new update, rollback, re-upgrade + unsupported newer formats | Correct version evidence, compatible records equal, documented incompatible boundaries |
| AC24 | Real annotated PGN/FEN/PDN and optional Lichess Study transfer | Legal moves, dates/result/rights and supported variations survive; limitations disclosed |
| AC25 | Keyboard focus, touch targets, contrast, enlarged text, menu/focus exit | Core actions reachable; no focus trap or zoom disable |
| AC26 | Final candidate full CI, dependency/license review, physical acceptance and release approval | All required gates satisfied on exact head; failures/skips documented; production sync remains off |

Reference fixture for AC05/14: standard start `1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4`. Select the position after White's fourth move: Black to move, Black bottom by default for a challenge, files h–a left to right and ranks 1–8 top to bottom. This is an open-ended question, not an asserted unique tactical solution. Include custom-root and special-rights fixtures separately. End-to-end journey: Play → Save → Review → Analysis → Card → Share → Statistics. Game appears exactly once in its appropriate population, and card/study creation does not increment competitive game counts.

## 15. Implementation and Codex work packages

Do not start overlapping edits while the current stabilization task is running. Wait for its actual completion report/branch state before assigning the next code change. The following work packages are product priorities and acceptance criteria, not assumed new phase numbering or automatic authorization to merge.

| Package | Scope | Exit condition |
| --- | --- | --- |
| S0 — Stabilize and integrate | Verify live branch/CI state; fix genuine regressions; reconcile existing PR stack safely; keep older traces | One reviewable baseline with known failures addressed and exact validation evidence; no production change |
| S1 — Shared workspace and navigation | Preserve accepted Analysis proportions; common geometry, board controls, context grouping, primary destinations and deep links | AC03/04/06/25, plus state retention across routes; visual owner review |
| S2 — Play and reference journey | Setup/active/completed, save/review/rematch, analysis handoff, card/share, statistics | AC01/02/05/14, end-to-end scenario and correct data attribution |
| S3 — Library and statistics | Actual authorized history, source reconciliation, evidence links, performance and exports | AC10–13/24; benchmark actual findings without unsupported hardware claims |
| S4 — Training and learning | Opening selection, personal puzzles, recall vs study, recovery, beginner experience | AC07–09; representative personal-game and novice feedback |
| S5 — Recreational workflows | Friends, physical games, clock, series and tournaments | AC15/16; verify existing features before adding missing ones |
| S6 — Devices and Connect | TV, independent phones, controller UI, group study, reconnect | AC17–20; physical tests, role and privacy acceptance |
| S7 — Data and offline | PWA, actual iPhone, transfer/backup, migration and rollback | AC21–23; safe release boundaries and private backups |
| S8 — Release | Final integrated evidence, owner review, exact commit and rollback point | AC26; explicit approval before merge/deploy; production smoke after authorized release |
| S9 — Optional services | Separate cloud sync and hosted room decisions | Independent security/privacy/cost/recovery acceptance and authorization |

Run physical/device and import acceptance independently where it does not interfere with stabilization. Do not insist that every optional extension be completed before the core local-first release; clearly document unsupported scope and owner decisions. If an important supported extension cannot pass safety/data/rules checks, fix it or deliberately remove it from advertised release scope with approval; never conceal the failure.

### Engineering assignment template

For each package, Codex should:

1. Inspect actual branch state, `AGENTS.md`, product requirements, architecture, roadmap, workflow and release evidence. Do not trust historical CI counts for a new commit.
2. Compare this specification to existing code and classify each requirement: implemented, partially implemented, missing, incompatible, deferred or awaiting physical acceptance. Avoid duplicate work.
3. Work in isolated branch/worktree from the reviewed baseline. Preserve changes from the active stabilization task. Keep existing routes, storage, rules and core tests. Use documented Node 24 and locked dependencies; no new framework or dependency unless justified.
4. Implement the smallest complete functional slice; run relevant unit/type/build/browser tests and retain traces. Do not weaken or skip failing assertions just to obtain a green run. Distinguish a test harness failure from an app defect after investigation.
5. Report changed files, branch/SHA, actual commands/results, limitations, choices made without owner guidance and next tasks. Update repository docs in the reviewed development candidate when coordinated; do not commit personal data.
6. Do not merge main, deploy, enable cloud services, force-push, clear user storage or make destructive migrations. Obtain separate approval for production and any irreversible decisions.

## 16. Owner review and decision log

Accepted direction (December 13, 2026): the overall in-chat functional design looks good; complete the design specification. This approves the product direction, not every proposed implementation detail or a production release.

Proposed defaults added by this specification: eight navigation destinations with secondary Connect/Settings; context-width guidance rather than fixed breakpoints; conditional resume/home ordering; named context tabs; keyboard/touch target guidance; explicit scope tiers; acceptance IDs and work-package order. These are adjustable after testing. Existing user requirements take precedence; do not turn deferred optional ideas into release blockers by default.

Known prior review blockers: browser regressions, intermittent WebKit offline/update behaviour, physical iPhone and TV/controller tests, authorized real history import, interoperability, branch consolidation and exact candidate validation. Verify current status before coding; they may have changed during Codex stabilization. The design document was prepared independently of the active repository; no current repository audit or new tests were performed for this document, no source files were edited and no deployment or synchronization was initiated.

### Repository reference documents

- [Product requirements](https://github.com/CGaoat328/chess-opening-trainer/blob/feature/english-checkers-pdn/docs/product-requirements.md)
- [Roadmap](https://github.com/CGaoat328/chess-opening-trainer/blob/feature/english-checkers-pdn/docs/roadmap.md)
- [Foundation audit](https://github.com/CGaoat328/chess-opening-trainer/blob/feature/english-checkers-pdn/docs/foundation-audit.md)
- [Workflow acceptance](https://github.com/CGaoat328/chess-opening-trainer/blob/feature/english-checkers-pdn/docs/workflow-acceptance.md)
- [Workspace prototype](https://github.com/CGaoat328/chess-opening-trainer/blob/prototype/board-workspace/docs/ux-play-prototype.md)
- [Release acceptance](https://github.com/CGaoat328/chess-opening-trainer/blob/feature/english-checkers-pdn/docs/release-acceptance.md)

These links identify the prior documented branches; Codex must locate their current successors if branch names change. This specification supplements rather than overrides legal, data-integrity, privacy and release safeguards in the repository.
