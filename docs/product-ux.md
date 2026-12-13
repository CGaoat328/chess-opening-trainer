# Product UX and information architecture
Date: 2026-12-12
Status: proposed product direction; implementation is incremental. Keep existing deep links, saved data, and local-first behavior. No release or sync activation.

## Evidence and references
Physical feedback: Windows desktop and iPhone joined a LAN study on port 4180. The board could scroll off screen, and the desktop room controls were too long and confusing. Local play lacked resignation and the catalogue was a static preview. These latter two were addressed in earlier candidates; compact room controls and opt-in focus mode follow.
Current route audit: navigation.ts exposes five groups and 18 destinations; the home route reproduces the entire route directory. Analysis already has notation, engine, opening theory, repertoire, recovery, workspaces and import. Dashboard combines daily training and longitudinal statistics. My games mixes import, library, replay and opening results. Repertoire mixes listing, edit, study and practice. Personal explorer mixes decision/gap analysis and position exploration. Rooms combines play, pairing, authority management, studies, annotations, puzzle queues, and presentation. These overlapping concerns are the primary redesign target.
References (patterns, not copied code or assets; descriptions reviewed 2026-12-12):
- https://support.chess.com/en/articles/8615183-what-is-the-game-explorer — current-position explorer inside analysis, personal/public opening study.
- https://support.chess.com/en/articles/10473022-how-do-i-use-game-analysis-on-the-app — options for reset, flip, share and continue against bot from selected position.
- https://github.com/oxagonal/chess — documented fixed mobile board, independently scrollable analysis tabs and bottom move navigation.
- https://lichess.org/page/blind-mode-tutorial — familiar analysis/study model with games, chapters, annotations and variations; accessibility.
- https://www.openingtree.com/ — game-derived opening trees.
- https://github.com/athishsreeram/tapchess/ — phone input separated from large-screen display. WebRTC is a reference, not an authorization to replace validated LAN transport.

## Principles
1. One task per screen. Show board, position status and immediate action first. Advanced tools are discoverable but not simultaneously expanded.
2. Consistent board shell: same square orientation, coordinates, click/drag, marks, promotion, keyboard navigation, selected move and board settings across tasks. Preserve each route's existing legality and progression rules; do not generalize authority, training grades or save semantics into display components.
3. Switch tabs without losing FEN, selected node, branches, comments, annotations, orientation, scroll state or original source record. Leaving a task should preserve recoverable work or explicitly explain destructive action.
4. Desktop: board and stable bounded workspace panel. Mobile: board sized from available viewport, bottom navigation, one independently scrolling panel; no board-originated page swipes; safe-area and keyboard-aware layout; optional full-screen focus and accessible exit. Do not trap keyboard focus or block scrolling outside an active focus screen.
5. Distinguish named catalogue continuations, personal game counts, public game counts, and engine recommendations. Do not conflate popularity with strength. No engine or opening suggestions during ordinary competitive games or unrevealed exercises. Preserve role/answer privacy; TV is a presentation surface, not a copy of host UI.
6. Familiar dark neutral surfaces and existing board themes; restrained accent, consistent spacing and button hierarchy; readable notation, active move, last move, check, turn and connection indicators. Icon-only actions require accessible names/tooltips; use text on uncertain/destructive actions. Touch targets >=44 CSS px where practical (board squares are spatial controls). No global browser zoom disable.
7. Prefer progressive disclosure: main controls are visible; contextual options in tabs, more menu or sheets; settings persist intentionally; setup and maintenance remain separate.

## Navigation and screen boundaries (target)
Keep five primary destinations plus a secondary settings action. Existing route paths remain available until migration tests confirm safe handoffs. Names below are user-facing intent, not new URLs yet.
| Destination | Entry and primary actions | Secondary / separate |
| --- | --- | --- |
| Home | Resume, train today, play, analyze, connect TV | compact browse all; no full directory by default |
| Play | Chess or checkers, computer/local/TV, side/difficulty/time, start or resume | setup on its own screen; active game shows players/turn/clocks, moves, undo where allowed, resign/draw and post-game actions; library and settings outside game |
| Study | Unified board workspace with Moves / Explorer / Engine / Notes tabs; opening name, position and navigation always visible | board editor, import/export, branch editing, save workspace/repertoire, play from position via contextual action; full searchable catalogue remains a browse view not a mandatory stop |
| Train | Today / Openings / Puzzles / Endgames / Learn; resume one drill quickly | setup choices before starting; board, instruction, feedback and hint/back/reveal/next during training; results on session completion; metrics outside active drill |
| Library | Games / Repertoire / Saved studies / Insights | Search, filter, select, import management, bulk analysis queue and history; original game immutable when branching; detailed reports open contextual review |
| Settings | Board / Controls / Accounts / Data & backup / About | advanced technical options, sync status, privacy, install/help and recovery. Not a gameplay panel |

## View contracts
- Active game: board, players, turn/check, clock if timed, legal controls, compact notation. Resign/draw only when allowed. Review, rematch/new game, save/export after ending. Game setup separate from active board. Do not silently terminate an unfinished game.
- Analysis: current opening, active notation, board navigation and tabs. Moves tab is the default; Explorer shows sources and legal continuations; Engine on/off and lines; Notes includes text and marks. A selected continuation updates the same board. Extra actions menu: PGN/FEN, new board, save line/study, play from here, share. Save feedback should not resize the board.
- Opening browsing: search/filter opening names/ECO; select result and enter the same study workspace; follow transpositions, branch, compare lines. Retain separate catalogue route for discovery and direct links until unified handoff is verified.
- Training: focus on one exercise; hint/reveal/back/skip only where permitted; clear progress and feedback; maintain exact recall versus assisted practice distinction. A user can return to a paused attempt. No full history dashboard while solving.
- Personal library: import/search/filter and selected-record preview. An explicit review opens the board with original record and selected ply. Insights supports whole-history trends and opens a selected position or creates an exercise.
- Rooms: setup/pair, then role-specific activity. Host control page may configure games, guests, study, training and persistence. Editor/player/guest sees only allowed controls; presenter sees display settings; TV shows board, turn/clocks, optional notation/analysis as authorized, no invitation credentials or hidden answers. Pairing QR visible only on request, hide after pairing. Focus mode hides management and offers exit. Do not replace LAN with WebRTC until separately reviewed and tested.

## Cross-task flows
- Play → game ends → review mistakes → create personal exercise or save opening line → train → resume daily plan.
- Study → explore opening → select reply → save to repertoire → practise line → test against bot from same selected position.
- Import history → analyze queue → identify recurring mistake/opening gaps → inspect actual game positions → targeted practice.
- Connect TV → choose activity → create room and pair phone → hide pairing → play/study/guess → save/finish; same room remains connected across view changes.
- Home → resume explicit unfinished session, not a guessed destructive new session.

## Implementation and acceptance
UX-1: home task launcher; keep complete directory accessible through native disclosure and existing navigation. This is navigation presentation only, no new storage.
UX-2: shared board workspace shell, starting with Analysis; stable tabs and panel sizes; mobile fixed board and bottom navigation. Preserve existing routes and regression contracts.
UX-3: integrate named/public/personal opening explorer and repertoire/study save handoffs in same position. Separate library management and opening browsing from editing.
UX-4: play setup versus game screen, legal contextual actions, post-game review/rematch, local/room roles. Train setup versus exercise screen; common focus/remote controls.
UX-5: room setup/pairing/controller/TV role-specific views, one-tap focus, controller settings, responsive accessibility.
UX-6: library/insights/settings organization, consistent design tokens, keyboard/touch and actual device acceptance. Release reliability and existing data migration tests remain gates.
Acceptance: desktop 1366x768 and 1920x1080; phone portrait/landscape and narrow viewport; no horizontal overflow; playing board never leaves viewport in focus; swipe from board does not scroll document; move and position unchanged by tab switch; hidden actions absent from tab order and unauthorized actions absent entirely; all core actions reachable without scrolling unrelated content; explicit exit, keyboard and promotion; typed input survives legitimate UI switching but never sends a stale command; no original record modification or progress duplication; visual and behavioral review on physical Windows/iPhone/TV. Automated browser coverage is not a substitute for physical acceptance.

## Readability and teaching feedback — implementation candidate
User explicitly prefers functional hierarchy rather than cosmetic redesign; existing board/pieces and interactions are liked. Make the screen title, section title, actual turn/result, input label, helper explanation, and transient status visually distinguishable. Use panel boundaries and spacing to group controls that affect the same task; status feedback belongs near its action and should not compete with game state. Avoid treating every piece of text as a heading or adding decorative cards around individual controls. Preserve meaningful error contrast and accessible status semantics.

Board settings now offer standard (existing default), large inside-square coordinates, and teaching mode with centered exterior file/rank labels on all four edges. Labels reverse with board orientation, respect Show coordinates, and are sized within the board frame, not added outside the viewport. The setting is opt-in, device-local and included in preferences backups; absent optional style fields retain legacy default/compatibility. Analysis tap-to-mark grid is inset to match the actual playable squares. Existing piece artwork/palette and movement rules are unchanged. Local chess displays a numbered, bounded White/Black SAN scoresheet with latest move highlighted; Analysis retains its clickable branch-aware notation and gains column headings. Local play separates game status, save feedback, player fields and bounded saved-game list. Analysis feedback and settings feedback receive a quieter, distinct style. Unit and browser tests added, including exterior label orientation, persistence and tap-grid geometry. Integrated verification and physical teaching-mode acceptance pending. Full cross-route scoresheet reuse, font-size controls for notation, shared-room typography and board-shell consolidation remain follow-ups.
