# Workspace usability and subtraction review

The goal is simple by default, powerful on demand, focused during an activity. Shared data does not require shared UI. Preserve existing deep links and stored records. No production promotion from this branch without release acceptance.

## Evidence from daily-use candidate e71b7b5

- Play route renders board player clocks and duplicate context-panel readouts; the initial cleanup retains period details and flag adjudication, and keeps fallback readouts when player strips are absent.
- Standard chess showed disabled Undo even when forbidden. Hide prohibited controls, preserve underlying policy checks. Checkers and casual play retain their allowed actions.
- Existing Focus hides navigation but also hides the scoresheet. Retain scoresheet without enabling forbidden history interaction; private-board mode remains distinct.
- Default play still exposes New game, Player names, Saved games and global navigation. Next checkpoint: contextual overflow, explicit safe leave/resume, and no game replacement without confirmation. Do not hide save failure, promotion, draw offer/response, flag adjudication or permitted pause.
- Eight global navigation groups and repeated Home shortcuts/directory links: define canonical destinations by task rather than deleting routes or deep links. Intentional Resume and user-selected pins are exceptions.
- Analysis, Statistics, Insights and Personal Explorer overlap. Consolidate entry points and task-specific tabs before introducing new pages. A library is the home of imports, export, collections and game search.
- Play route mixes setup, state, persistence, rendering, clocks and styles. Extract view-only components incrementally, keep single ownership of timer, rule and save state. Avoid wholesale file moves or unrelated refactors.

## Proposed navigation and interaction
Home: resume, start, today's practice, selected shortcuts.
Play: opponent/setup, local chess/checkers, clock and tournaments; active board is a dedicated workspace.
Train: learn, puzzles, openings, endgames and coaching.
Analyze: board, review, reports, opening statistics and analysis queue.
Library: original games, saved positions, repertoires and collections; account import/export.
Profile/More: identity, preferences, backup, optional connections. Do not repeat the whole directory on every screen.

Common journeys target: resume 1 action; start using remembered options 2; bot start 2–3; review from result 1; resume practice 1; hint 1; find game 2 + search. Safety confirmations are deliberate. One prominent primary action, smaller secondary visuals with adequate touch targets (aim 44 CSS px on phones), contextual overflow for rare actions, no duplicated clocks or opening assistance during competitive play. Preserve keyboard access and critical notices. Avoid background import/analysis competing with an active clock or engine opponent.

## Usability evidence to collect
Extend existing visual-audit.spec.js rather than duplicate it. Compare actual board edge, controls above fold, total and manual scrolling, layout shifts, duplicate route links in default and expanded states, action count, touch targets, keyboard focus and meaningful contrasts. Test 320x568, iPhone WebKit, desktop and actual iPhone. Track results by exact commit and separate automated results from observed device results. Use synthetic games, never personal data in artifacts.

## Open-source review queue
- Lichess: activity-based round/analysis/puzzle modules, contextual menus, study and analysis workflow. https://github.com/lichess-org/lila
- En Croissant: database filters, live engine vs reports, repertoire build/train, separate engine management. https://github.com/franciscoBSalgueiro/en-croissant
- OpeningTree: combined account histories, filtered move tree and interaction test plan. https://github.com/openingtree/openingtree
- Listudy: spaced repetition and focused practice. https://github.com/ArneVogel/listudy
- Lucas Chess: progressive lessons and remembered opponents. https://github.com/lukasmonk/lucaschessR
- Maia: human-like opponent behavior, evaluate rating coverage and model performance before adoption. https://github.com/CSSLab/maia-chess

References are candidates for deeper inspection; no timed competitor usability study or third-party code reuse is claimed. For each proposed integration record user task, existing gap, actual interaction count, maintained upstream version, license compatibility, resource cost, offline support and whether simpler in-house functionality already solves the task. Reject features without an identifiable benefit.

## Follow-up order
1. Validate the small gameplay cleanup.
2. Active-game overflow and navigation simplification with safe return and clock behavior.
3. Canonical navigation, visual hierarchy and measured user journeys.
4. Private synchronization, incremental account refresh and desktop analysis queue (do not enable cloud writes until migration/recovery/privacy tests pass).
5. Consolidated analytics and training; optional hardware and advanced features later.

