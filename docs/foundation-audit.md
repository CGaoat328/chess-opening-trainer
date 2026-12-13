# Foundation audit and consolidation decision

2026-12-12 — source-level audit, not a rendered application comparison. Candidate inspected: `4dfd9b53959e51ce3a1e9e37b9d5d34587b1daa1`. Keep draft PR #16 intact and production sync/deployment disabled.

## Verified ancestry

GitHub compare against `maximevince:main` found common ancestor `d8785a78adeafa84f798b29a59eab490a4aaca71`, candidate 558 commits ahead, zero behind at inspection, 297 returned changed-file entries (not a quality metric). Our main was previously 299 ahead. The [upstream](https://github.com/maximevince/OpenChessTrainer) README and [original plan](../initial_plan.md) describe two primary activities: Train and Review. This is a real extension of the upstream code, not a rewrite. The original author's decisions in initial_plan.md are historical, not necessarily the current owner's approvals.

| Foundation | Source observation | Decision |
| --- | --- | --- |
| SvelteKit, Svelte 5, TypeScript, static adapter | Upstream and current README use same stack | Retain; avoid framework migration |
| Board and pieces | Existing src/lib/board/Board.svelte and board-theme.css extended | Retain rendering, preferences and piece assets |
| Opening trainer | src/routes/train/+page.svelte imports and instantiates Trainer; upstream ForkPanel, FeedbackPanel, MoveList retained | Improve the original training experience, do not replace trainer logic |
| Review | src/routes/review/+page.svelte reuses analyseGame, EvalGraph, EvalBar, Board and trainer feedback/notation | Integrate existing review with full library and selected position |
| Rules and engine | Existing chess.js/Stockfish worker; local play and analysis reuse Board and engine | Share domain services, not session permissions |
| Analysis and play | New routes; chess rules and game/analysis tree logic already present | Consolidate presentation, preserve activity-specific legality and save semantics |
| Sharing | src/lib/ShareDialog.svelte has link and PGN tabs; src/lib/share.ts supports review/practice state | Extend with position card image flow; no independent sharing app |
| Scoresheet | src/lib/board/ScoreSheet.svelte renders numbered SAN and follows latest move; Analysis has branch-aware LineBrowser | Shared presentation contract, preserve branch semantics; improve selected history navigation where permitted |
| Personal records | Existing IndexedDB, stable IDs, reports, recovery drafts, import checkpoints and backup coordination | No storage replacement; keep original data and migration gates |
| LAN rooms | Separate authoritative room state and companion transport | Keep current transport; presentation must be role-specific |

## Source-level UX findings

- `src/lib/navigation.ts`: 18 destinations in five dropdown groups; header uses grouped menus. Home now has a four-task launcher plus library links and full-directory disclosure. This is progress from the previous flat directory, but statistics is not first-class.
- `src/routes/play/+page.svelte`: mode, difficulty, side, new chess/checkers, player name fields and saved local games are displayed around active board; setup/active/results still mixed. Board and scoresheet are shared, but permanent configuration conflicts with owner feedback. Source confirms saving/retry, opponent turns, legal checkers controls and resign logic: preserve these.
- `src/routes/analysis/+page.svelte`: already uses Moves/Explorer/Engine/Library/All tools tabs. The board derives selected FEN from variation tree. Preserve that selection, branch history and drafts while simplifying tools.
- `src/routes/+layout.svelte`: shared restoration gate and skip link, header and footer. Keep recovery blocking; avoid letting navigation refactor accidentally bypass it. Offline controller presence is not proof of all assets ready.
- `ScoreSheet.svelte`: auto-scrolls latest and has fixed maximum height; does not itself implement selectable historical moves. Do not promise live history navigation without integrating it with the relevant controller.
- Existing training dashboard and bulk-analysis routes both expose performance information. Personal explorer and repertoire already support overlapping opening decisions. Room route has mixed setup, host administration and role views per product-ux.md. These are consolidation opportunities, not reasons to delete data or functionality.
- User reported board scrolling away, confusing long desktop panel, monotone text, insufficient coordinates, and likes existing board and Chess.com interface. These are acceptance requirements, not optional styling changes.

## Route-to-intent mapping (proposed)

All 18 routes must stay reachable/deep-link-compatible until handoffs and parity are proven. This is a design map, not permission to remove routes.

| Existing route | Proposed ordinary entry | Consolidation |
| --- | --- | --- |
| /play | Play | separate setup / active / results; chess/checkers selector |
| /rooms | Connect / Play with friends | pairing and role-specific workspace; host administration separate |
| /analysis | Analysis | central position workspace |
| /openings | Analysis / Train | searchable catalogue; direct open into same position |
| /repertoire | Analysis / Train / Library | prepared responses contextual; management as separate view |
| /personal-explorer | Analysis / Statistics | personal continuations and evidence at same position |
| /dashboard | Home / Train / Statistics | training plan separate from performance reports |
| /train | Train | retain upstream trainer and contextual controls |
| /personal-puzzles | Train / Review | exact exercise handoff; assisted vs unassisted |
| /endgames | Train | exercise chooser |
| /learn | Train | optional learning and notation |
| /my-games | Library | import/filter/replay/record management |
| /review | Library / Analysis | same game/selected ply; original immutable |
| /checkers-review | Library / Analysis | game-specific rules and notation |
| /bulk-analysis | Statistics / Library | queue, coverage, evidence drill-down |
| /settings | Settings / quick board preferences | general settings separate from active game |
| /accounts | Library / Settings | identity and import management |
| /backup | Settings / Library | backup health and transfer |

Proposed top-level navigation to test: Home, Play, Analysis, Train, Statistics, Library; Connect and Settings secondary. Friends and position cards accessible within Play/Statistics and Library/contextual Share respectively; don't make them separate permanent destinations until user testing warrants it. This updates the earlier proposed map, pending owner review.

## Alternatives and decision gate

| Approach | What to verify | Present decision |
| --- | --- | --- |
| Consolidate current fork | Reuse components, reduce navigation, one vertical end-to-end slice with no data loss | Preferred reversible experiment |
| Clean branch from upstream with selected extensions | Compare usability and extraction effort; retain backup compatibility and all approved workflows | Fallback if current presentation cannot be isolated economically |
| Lichess ecosystem | Mature interactions/studies; server complexity, license, offline/PWA needs | Evaluate as reference and compatible components |
| En Croissant | Database and review workflows; desktop assumptions, library/engine adapters | Evaluate as reference; no adoption decision |
| OpeningTree and other personal-stat projects | Position-based statistics and visual presentation; license, data model and offline suitability | Research targeted reuse before implementing new analytics |
| Rewrite or combine full apps | Migration, ongoing maintenance, duplicative rules and services | No justification at present |

Do not copy proprietary Chess.com assets/code. Inspect licenses and dependencies before reusing other projects; maintain GPL and asset attribution. No external reference is an approved dependency based on this audit.

## Remaining evidence

This inspection did not clone/run the candidate, capture new screenshots, benchmark user tasks, test alternative applications, or establish current CI status. Existing feature and release notes provide historical evidence only. Compare original and current rendered versions with synthetic games and separate storage origins. Record exact SHA, browser, viewport, task clicks, scroll/visibility, state continuity, confusion and failures. No personal account records in screenshots or public artifacts.

Run the same tasks: start bot game; navigate/review saved game; explore opening and save response; filter stats and open evidence; prepare/share position; phone portrait/landscape; reconnect TV. Mark unsupported tasks explicitly rather than scoring them as broken. Use [workflow acceptance](workflow-acceptance.md). Existing release blockers (physical Safari/Home Screen, intermittent WebKit/offline issues, real imports, interoperability, upgrade/rollback) still apply.

## Exit

A source audit is complete enough to propose a reversible reference slice, but foundation decision remains provisional until the owner has reviewed requirements and actually compared rendered workflows. Preserve the existing candidate and create an isolated UX integration branch or prototype before substantive UI changes; no merge to main or release.


## G1 — reproducible rendered comparison harness

Added `browser-tests/ux.config.js` and `browser-tests/ux-specs/baseline.spec.js`. Browser acceptance now has an independent UX baseline job that checks out the exact upstream ancestor, builds each version using its own lockfile under Node 24, disables the fork's sync pilot, and runs them on distinct localhost origins (4181 upstream, 4182 fork). Four viewport projects: 1366x768 and 1920x1080 Chromium; iPhone 13 portrait and landscape WebKit emulation. No real accounts, private games or deployed services are used.

The intended capture set is shared Home, Trainer setup and active free play, Review picker and replay of the same legal synthetic PGN. Fork-only captures cover local Play, Analysis, empty/populated history and dashboard, and Rooms. Unsupported upstream features are not artificially classified as failures. Each snapshot includes a viewport image, full-page image and JSON containing document/board dimensions, board containment at initial scroll position, rendered control labels/bounds and scripted actions. These are diagnostic observations, not a usability score or proof of touch/drag stability; clicking/scrolling behavior and real-device review remain follow-ups. CI artifact `ux-baseline-comparison` includes both source SHAs, screenshots, metrics and failure traces; review before changing layout. The run may use a PR merge-test commit, so inspect recorded SHAs. Retention 14 days. 

A noteworthy upstream source finding: its trainer already distinguishes setup from active/post-game, puts fixed-order move controls first, and retains the same board. Preserve that interaction pattern and compare before implementing a competing shared shell.

Local execution was blocked by GitHub DNS resolution in this environment (Node 22 also differs from the required Node 24); no rendered comparison or screenshots have been inspected yet. CI execution and artifact review are pending. No application runtime code changed; no release or deployment. Keep G1 open until comparison evidence is reviewed.
