# V1 feature inventory and remaining acceptance · 15 December 2026

Status: **HOLD — not released**. This is a current-scope overlay on the historical [requirements crosswalk](requirements-traceability.md), not a replacement for the original [owner requirements](product-requirements.md). The last completed verification reference is `9f6b9c0810cc047aea8789540dd34a9d86262be1`; stabilization through `50386f8` is integrated and its CI is running. New regression corrections in this pass remain unaccepted. This register does not promote historical V statuses into exact-head passes.

## Master tracker

| Batch | Implementation | Acceptance / next action |
|---|---|---|
| 1 Repository and requirements | Inventory complete | Maintain crosswalk |
| 2 Architecture review | Source review complete | Revisit only changed components |
| 3 Reliability | Integrated | WebKit offline and rollback remain blockers |
| 4 Core usability | All five batches integrated at 145bbda | Preflight passed; regression and device acceptance open |
| 5A Consolidation | Integrated | Full regression has failures |
| 5B Gameplay/training | Integrated ee1d0c3 | Verify cancellation, hints, retry and undo |
| 5C Imports/analysis/stats | Integrated e14e347 | Exact replay verifier, real-account counts and scale |
| 5D Responsive/a11y | Integrated 06116d9 | Six viewport sizes, physical gesture/zoom/reader |
| 5E Storage/backup | Integrated c9ed728 | Conflict containment, clock rollback and restore |
| 5F Requirements | Reconciled here | Integrated; exact-head acceptance open |
| 6 Mobile beta | Deferred | [Mobile kit prepared](mobile-beta-acceptance.md); isolated acceptance only after renewed authorization |
| 7 V1.0 release | Pending | All mandatory gates, then explicit approval |

## Feature-by-feature disposition

Status terms: **covered** means relevant automation passed on 9f6b9c0 or an explicitly identified earlier head, not full feature acceptance; **implemented** means source present but end-to-end acceptance outstanding; **partial** means a known scope gap; **deferred** means not a release dependency.

| Requirement IDs | Feature | Current state / limitation |
|---|---|---|
| P01–P03, P05–P06 | Local chess/checkers, bots, rules, result, save/resume, profiles | Covered in preflight; offline cold launch remains gated; named chess bot adaptation and timed games included |
| P04, H03, A05 | PGN/PDN/FEN, annotated export, independent study | Partial; independent reader and exact transfer evidence needed |
| P07–P08, H10 | Physical recording, standalone clock, match/round robin | Implemented; physical exercise and private rating scope remain |
| P09, U12–U14 | Shared TV/room play, reconnect and group learning | Optional local implementation; physical LAN/TV acceptance deferred from core release where not used |
| H01–H02 | Two Chess.com identities, Lichess, incremental and repeat import, original links | 14 synthetic import tests passed; authorized real counts and duplicate reconciliation outstanding |
| H04–H06, H09 | Filters, separate populations, results, ratings, openings | Implemented; compare real exports and attribution |
| H07–H08, H11 | Engine quality, recurring mistakes, comeback/defence and conversion | Implemented/partial; exact original replay verifier integrated, engine accuracy and sample coverage still require validation; no certified brilliant count |
| H12–H14 | CSV, organization, transpositions | Partial; custom reports/PDF and advanced structure searches not core |
| A01–A04, A07, A10 | Board, analysis, engine, opening explorer, editor | Implemented; shared controls passed focused preflight; repeating-line regression corrected; other regression failures open |
| A06, T03, T09 | Review/training/analysis handoffs and separate practice | Implemented, same-tab latest-only transfers; no promise of persistent nested handoff |
| T01–T02, T04–T08, T10 | Opening practice, hints, recall, personal puzzles, beginner lessons | Implemented/partial; engine cancellation and feedback recovery integrated; full journey acceptance open, physical novice journey open |
| C01–C08, C10 | Position cards, alternate answers and PNG sharing | Implemented; native share and remaining authorized contexts need acceptance |
| U01–U09, U16 | Responsive board, intuitive menus, feature visibility, keyboard/touch | Implemented/partial; full navigation remains default, optional simplified layout; new viewport and accessibility checks pending |
| U10, S04, S07 | Offline PWA, backup and update/rollback | Blocked: WebKit navigation and old-build reactivation; timed bot legacy editing unsupported |
| S01–S03, S05–S08, S10 | Attribution, local-first, data integrity, release safety | Storage integration passed; latest regression repairs and license/device/real-data sign-off open |
| P10, H15, A09, C09, U15, S09 | Public matchmaking, automatic account login, native/hardware, cloud sync and optional extensions | Deferred/excluded; do not enable sync or external services |

## Latest completed baseline: 9f6b9c0

- [Preflight](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211279): 849 units passed, 2 optional benchmark skips; 0 type errors, 10 warnings; workflow passed.
- [Storage](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211381): 20/20 passed.
- [Full regression](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211348): 408 passed, 6 failed, 14 skipped. Failures: duplicate Back to live locator (both), incorrect empty report fixture for a one-move original (both), mobile collapsed menu not opened, mobile 38px target against 44px requirement. This pass scopes controls, supplies exact move evidence, and fixes analysis touch minimums. No size threshold relaxed.
- [Offline](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211296): saved moves 5/5; engine navigation 2/5.
- [Upgrade](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211323): Chromium passed; WebKit rollback failed.
- 50386f8 integrates 5G warning cleanup, 5H diagnostics and 5I mobile kit. See [WebKit investigation](webkit-investigation.md). Exact-head validation in progress; no acceptance of later fixes yet.

## Historical exact-head evidence: 145bbda

- [Preflight 49497247995](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49497247995): 845 unit tests passed, 2 benchmark skips, zero type errors and 10 warnings, build passed, 156 competitive browser passes and 2 skips, 14 import passes.
- [Storage integration 49497247917](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49497247917): passed.
- [Full regression 49497247915](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49497247915): shard 1 passed; shards 2 and 4 failed the same Review repeating-line test (End already disabled because source ply is now restored); shard 3 running at inspection. Fix test to exercise Start then End and retain popup/repetition/8-ply assertions. No retry or assertion removed.
- [Offline isolation 49497248098](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49497248098): saved moves 5/5, engine/navigation 4/5 with WebKit internal error. No established root cause.
- [Installed upgrade 49497247706](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49497247706): Chromium pass, mobile WebKit missing expected version footer. No established root cause.

## Mandatory next acceptance

1. Integrate staged repairs only onto unchanged candidate, without force or rewriting history. Run typecheck, units, root and Pages build, competitive/import, storage, full regression and both offline repeated scenarios on that exact head. Resolve genuine failures; record intentional exclusions.
2. Isolate WebKit offline and worker activation independently using existing diagnostic artifacts. Require 5/5 saved-move and engine/navigation without retries and exact version/record preservation through upgrade/rollback/re-upgrade. Do not assume a cache workaround has repaired the browser.
3. Verify timed computer record preservation through read-only older-build rollback and paused new-build resume. Older build editing/import is incompatible; no live downgrade.
4. Only with renewed explicit approval, create an isolated cloud-disabled HTTPS preview, confirm served SHA, and use synthetic records. Existing phone origin and production remain untouched. Use [physical checklist](physical-acceptance.md) for iPhone/iPad Safari and installed PWA, portrait/landscape/split view, offline cold start, save/reopen, touch, keyboard, zoom and screen reader. Export backup outside test origin.
5. With owner consent, separately reconcile real public account histories, statistics, exports and large-library performance in private. Keep usernames and original games out of Git. No automatic login.
6. Record remaining risks, distribution/license review and owner acceptance before asking for separate production promotion approval.

When blocked, continue other independent tasks; return to the unresolved gate. Do not mark release requirements passed merely because implementation exists. No production merge, deployment, sync activation, credentials or live data in this pass.
