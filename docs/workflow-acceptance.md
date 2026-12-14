# Workflow-led delivery and acceptance

Status: proposed implementation plan, 2026-12-12. Review against [product requirements](product-requirements.md) and [foundation audit](foundation-audit.md). Existing technical roadmap remains implementation history and release constraints, not an instruction to keep expanding features. Do not merge, deploy or enable production sync.

## Delivery sequence

| Gate | Deliverable | Exit evidence |
| --- | --- | --- |
| G0 — scope | Owner-reviewable requirements and source audit | Owner reviews material scope decisions; unresolved proposals marked, not silently assumed |
| G1 — baseline | Original upstream and current fork rendered side-by-side | Same task fixtures, desktop/mobile captures, friction and source limitations logged |
| G2 — reference design | Reversible working browser prototype (optional Figma for layout alternatives) | Owner chooses layout after using it; no gameplay/data regressions |
| G3 — reference slice | Play → Save → Review → Analyze → Create card → Share PNG → Statistics | Real end-to-end run on desktop and iPhone, automated fixture coverage, verified persistence |
| G4 — integrate | Study, training, library and statistics use shared workspace/handoffs | Existing links preserved; all approved tasks discoverable; no score/record duplication |
| G5 — recreational | Friends, physical games, checkers, TV and controller workflows | Approved scope only, real-device trials; correct permissions and separate stats |
| G6 — release | Offline, data recovery, accessibility, performance and device acceptance | Exact candidate CI, documented remaining limitations, owner release approval; sync separate |

Start with G0/G1, then a small G2 prototype in an isolated branch from the preserved draft. Do not design all screens in advance or rewrite the framework. Prefer working prototypes using existing Board, ScoreSheet and rule services over static mockups for chess behavior. Use screenshots/wireframes for comparison, not substitutes for testing. Time estimates in conversations are rough budgeting, not commitments.

## User journeys

| ID | Start → finish | Key acceptance |
| --- | --- | --- |
| W01 | Home → setup → active chess/checkers → result → save/rematch | Settings hidden; legal moves, turn and result accurate; no unrelated scroll; no silent discard |
| W02 | Open position → explore legal branches → engine/notes → save study | Tab switch preserves exact node, history, marks; originals unchanged |
| W03 | Import library → pick game/mistake → review → practice | Exact game/ply and provenance; no future moves in drill; retry/resume correctly |
| W04 | Statistics → select source/accounts/time controls/period → open supporting games/position | Correct denominators, scope, analysis coverage and distinct rating pools; no hidden duplicate games |
| W05 | Open opening → explore public/personal replies → prepare → practice → continue vs bot | Same position and legal prefix; source frequency vs engine vs recall kept distinct |
| W06 | Selected position → create card/question → preview → copy/share/save PNG → optional answer | Correct orientation and move number, legal validation, no spoilers, actual Messages sharing |
| W07 | Choose friend/local guest → game or match → record → head-to-head | No account required; stable identity when supported; no bot results mixed |
| W08 | Physical board game → optional clock/recording → save result or full moves → review | Honest distinction between result-only and replayable records; no fabricated moves |
| W09 | Connect TV → pair phone(s) → play/study → reconnect → save | Separate display/controls; authoritative state, private roles, no stale command |
| W10 | Install → offline readiness → disconnect → play/study → reopen | Physical iPhone standalone and Safari, local engine/assets, last confirmed save |
| W11 | Import → organize → backup/export → restore or upgrade/rollback | Preview, validate before write, preserve identities/records; recovery under interruption |

## Reference slice: exact scenario and acceptance

Use synthetic fixture game with standard start: 1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4. Continue with legal moves, finish by an allowed result. Select the historical position after 4.Nxd4 for a Black-to-move open-ended card; no claim of a forced solution. Choose a named study variant with a custom starting move number for additional checks. Real user histories are not committed.

1. Home provides a clearly labelled Play entry. Setup selects computer/local, side and strength where applicable. No account is required. Keep current saved games accessible without permanent listing beside the board.
2. Active game: players, board, turn/check, score and applicable actions. Configuration stays in setup or contextual quick settings. On desktop 1366x768 and 1920x1080, board fits viewport and doesn't move when status/notification or score length changes. At representative narrow iPhone viewport, dragging/tapping board does not scroll document; other content still scrolls normally. Respect zoom, focus and safe areas. Clocks only where implemented and supported; no fake timer.
3. Complete game using legal result, persist once under stable ID. Post-game actions: Review, Rematch, New Game. If save fails show retry, not success; do not duplicate on retry. Move browsing is distinct from live game state.
4. Review same saved game at selected ply. Open Analysis with validated root and prefix when available. Branching doesn't edit original or change game result. Change tab without losing FEN or marks.
5. Use contextual Share Position / Create Card. Preview question and exact board with coordinates; default challenge Black bottom, ranks 1–8 top to bottom and files h–a left to right. Optional preceding SAN, move number, opening and special rights. Hide future moves, solution, engine arrows/evaluation and private metadata. Separate answer/back only if deliberately authored. No assertion of objective best move or forced mate without evidence. Render crisp PNG locally using existing assets; copy, native share if supported, download fallback. Actual iPhone Messages delivery requires physical test. Do not bypass existing competitive/room permissions.
6. Return to game library and statistics. Completed human vs human game appears exactly once in that population; bot games are separate; analysis and card creation do not increase game count. Drill-down reopens original game/ply. Unknown analysis coverage is shown as unknown, not zero.

## Visual and interaction contract

Benchmark Chess.com, not its proprietary assets. Keep current board/pieces. Warm neutral surfaces and existing design tokens; reserve accent for primary action and selected state. Title, turn/result, notation, feedback, labels and explanatory text visibly distinct. No permanently expanded game configuration, import/admin panel or debug diagnostics. Standard board shell with bounded context panel; one contextual menu or temporary sheet for secondary actions. Setup, active and post-game are separate states. Shared component improvements must not homogenize legality, training scoring or multiplayer authority. Focus mode opt-in with obvious exit. Suggested navigation in foundation audit is provisional.

## Baseline/prototype test sheet

Record exact build/SHA, browser/device, viewport, origin, fixture, task, result, number of interactions, whether board stayed visible, unexpected scrolling, state continuity, clarity, errors, screenshots and remaining issues. Count clicks/taps from agreed start; don't optimize a click metric at expense of safety. Baseline tasks include: start game; change appearance; resign and rematch; find a historical position; explore alternate opening; import/filter games; return from analysis; inspect performance; create/share card if available. Mark unsupported tasks N/A, not failed. Compare rendered upstream/current/prototype, not just source. Never publish personal identities, history, private room invitation or actual backup.

| Environment | Required evidence |
| --- | --- |
| Desktop Chromium 1366x768, 1920x1080, long score | Layout screenshots; viewport/independent scroll and keyboard assertions |
| Mobile WebKit emulation, narrow portrait and landscape | Responsive, touch/focus/promotion, no horizontal overflow, safe area |
| Physical Windows and iPhone Safari/Home Screen | Ordinary play, drag/tap, navigation, resume, native sharing, offline |
| TV via HDMI and trusted LAN with phones | Readability, separate role views, reconnect, hidden answers |
| Offline and migration | Initial cache then disconnected startup, engine, save, restart, backup equivalence and rollback |
| Library and real sources | Synthetic large-library tests plus user-authorized live imports and interoperable PGN/PDN; no secrets in Git |

## Definition of done

For each slice: approved or explicitly provisional intent; functionality reused where possible; exact candidate tests; desktop/mobile screenshots with meaningful states; complete journey verified; no loss of original game/training state; accessibility and legal/role checks; visible errors and retry; remaining issues and physical acceptance clearly reported. Track status separately: specified, implemented, automated verified, physical verified, owner accepted. No claim of complete based solely on unit tests or number of commits. Existing [release acceptance](release-acceptance.md), [architecture](architecture.md), [offline](offline-pwa.md), [restore](restore.md), and [room boundaries](shared-tv-rooms.md) remain required. No production changes.

## Work immediately after this documentation increment

- Owner review: prioritize/revise/defer requirements using IDs. Keep stats, recreation, analysis and cue cards central; don't hardcode personal rating or accounts.
- Run rendered baseline with upstream/current in distinct origins, using synthetic records. Collect design references and actual usability evidence.
- Compare two practical desktop layouts (familiar Chess.com-style sidebar and more compact board-first variant); adapt preferred layout to phone. Establish shared shell only after testing actual interaction.
- Implement smallest reference slice increment, preserving the draft as fallback. New speculative features remain deferred unless the owner deliberately changes scope.
