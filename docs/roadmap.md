# Development roadmap

> **13 December · Assignment 02** — [Draft #21 and implementation evidence](assignment-02.md) update the earlier baseline below. Follow the [functional specification](functional-specification.md), [requirements matrix](requirements-traceability.md) and [pending device checks](physical-acceptance.md). Release approval remains open.

See [contributor guidance](../AGENTS.md) and [architecture decisions](architecture.md).


## Assignment 06 owner usability

Library titles, event metadata and page-bounded catalogue lookup improve game discovery. One-destination navigation opens directly, fresh Statistics entry selects all identities, and organization controls no longer precede the replay board. Inline validation, checkers square-number preferences and replay highlights address owner feedback. Comparison tools are collapsible. Review the [current checkpoint](development-status.md) and exact-head CI; physical accessibility and device acceptance remain separate.

## Assignment 05 position cards

Play and active Train now use the shared position-card editor. A saved exercise can include alternative lines, each available as a separate answer PNG. See the [checkpoint and backup compatibility notes](development-status.md) and [AC14 coverage](requirements-traceability.md).

## Assignment 04 training and organization

Active Train recovery restores legal move history and resumes only an unfinished computer turn. My Games, Review and Analysis share organization actions. Collections, favourites, tags, archives and exact bookmarks use an optional backup extension. Narrow Home uses two columns and Train keeps immediate controls by the board. See the [checkpoint and next task](development-status.md), [organization data contract](game-organization.md), and [physical acceptance targets](physical-acceptance.md).

## Assignment 03 core workflows

Library, saved-game Review, Analysis and repertoire practice preserve their supported history state. The narrow replay opens at the board and uses the shared notation and coordinate preferences. Statistics can open verified positions immediately before or after a graded move. Account-specific evidence and CSV use the same population. Puzzle coverage includes a legal alternate mate, interrupted persistence, a revealed attempt and exactly one event per attempt.

Live Train still needs a checkpoint and legal replay of its active board, selected opening and feedback. Use the [current development status](development-status.md) for the next batch and the [requirements matrix](requirements-traceability.md) for remaining acceptance.

## Assignment 02 continuation

Start at the [persistent development status](development-status.md). S5/S7 now validate newly merged match and tournament records before writes. Both browser engines transferred the same tournament twice between profiles and retained standings. Same-ID game differences are counted before and after merge. Explicit setup links now avoid extra saved games. A confirmed local save now guards auto-resume against an incomplete index. Next check browser Back and narrow-window historical review.

- S1/S4 · Quick starts precede the activity cards. Home shows the analysis draft count and links to the existing recovery chooser, paused drill and puzzle. Starting a fresh attempt asks before replacing a tab checkpoint. No new attempt or draft format. After 09eb503, Pages build and ten focused checks across Chromium and WebKit passed, including two retained analysis drafts and cancelled replacements. Physical novice and screen-reader review remain pending.
- S2/S3 · The Stockfish journey now checks actual review and independent rematch IDs. Library return restores filters, grouping and page. Statistics retains session scope, includes explicit local modes in CSV and treats missing modes as unknown. See [development status](development-status.md) before choosing the next task.

## Product consolidation — next delivery gate

The [product requirements register](product-requirements.md) is open for owner review. The [foundation audit](foundation-audit.md) confirms upstream reuse and maps overlapping routes; it is source-level only. Follow [workflow-led delivery and acceptance](workflow-acceptance.md) for the next work: scope review, rendered baseline comparison and reversible reference prototype before broad refactoring or speculative feature expansion. Existing numbered phases below remain implementation history and release evidence; their technical constraints and unresolved acceptance are not waived. The stacked candidate includes position cards with PNG export, a single authored answer line and review progress. Alternative answers and physical sharing acceptance remain open. No production deployment or sync activation.

## Stabilization on 13 December 2026

The [engineering handover](local-first-handover.md) records the actual PR ancestry, failing runs, fixes and remaining work. Use the refined Analysis workspace as the reference across desktop, split and narrow windows. Prioritize the [release gates](release-acceptance.md) before extending the prototype. Keep the hosted sync branch separate.

## Baseline on 12 December 2026

The reviewed checkout is the second local-first beta at `2bd7da2` (package 0.5.0). [The original plan](../initial_plan.md) covers the opening trainer, Stockfish and review foundation. Later work is recorded in commit history and feature notes. At that point no AGENTS.md, consolidated phase list after 83 or new release criteria were present. Phase numbers 84–85 below are local review labels derived from the outstanding PDN import item in the personal trainer notes.

| Area | Implemented at the baseline | Evidence |
| --- | --- | --- |
| Trainer and review | Bundled opening books, local Stockfish worker, move feedback, hints, review and evaluation graphs | `src/routes/train`, `src/routes/review`, `src/lib/engine` |
| Personal library | Public history checkpoints, PGNs, local chess and checkers, analysis, filters and grouped export through phase 83 | [Library notes](personal-trainer.md), [practice notes](personalized-practice.md) |
| Study and training | Repertoire, bulk reports, spaced reviews, dashboard, optional puzzle continuations and alternatives, reply preparation, endgames and lessons | [Phases 52–79](personalized-practice.md) |
| Analysis | Named workspaces, variation navigation, per-position drawings and independent recovery drafts through phase 82 | [Workspace behavior](analysis-workspaces.md) |
| Storage and release | Static Pages deployment, service worker, manual plain/encrypted backups and isolated Supabase repertoire pilot | [Offline](offline-pwa.md), [transfer](sync.md), [pilot](automatic-sync-design.md) |

Historical CI run IDs in the feature notes describe earlier commits. Check the candidate separately. Production cloud features remain disabled.

## Changes ready for review

- **84 — English checkers file import.** Validate a full file against legal moves before saving. Keep imported records separate from editable games. Support legacy and dated local exports, replay, checkers review, duplicate protection and backup restore.
- **85 — Library results and identities.** Scope player names to imported PDNs. Credit Black for a first-player win in both local and imported checkers. Verify result filters and file transfer between isolated browser contexts. See [format and limits](personal-trainer.md).

## Current development

- **86 — Dependency review.** Patched framework versions and static build migration. Both dependency audits are clean. See [migration notes](release-stabilization.md).
- **87 — Handover.** Added contributor instructions and architecture decisions. This file is the active roadmap. Earlier numbered notes remain historical evidence.
- **88 — Import scale.** Added [repeatable synthetic imports](library-benchmark.md) and browser storage checks.
- **89 — Recovery.** [Resumable public history and PGN imports](sync.md) with committed batches. Live API behavior remains unverified.
- **90 — PWA acceptance.** [Local installation and offline checks](offline-pwa.md) passed in desktop Chromium and mobile emulation. Physical iPhone acceptance remains open.

## Phases 91–94 on draft PR #16

The previous review point was `cb4f905`. The new work is for review on `feature/english-checkers-pdn`. No production release is included.

- **91 — [Backup resilience](restore.md).** Keep v1, verify optional checksums, validate a full merge and recover interrupted writes before resuming use. Synthetic failures cover quota, interrupted rollback and legacy history upgrades. Native cross-database atomicity and concurrent writers remain limitations.
- **92 — [English checkers](checkers.md).** Voluntary claims, draw offers, undo and saved-game recovery. Support bounded GameType 21 setups, abbreviated unambiguous captures and variation replay. The computer does not claim draws. Full PDN conformance and a custom setup editor remain open.
- **93 — [Sync readiness](automatic-sync-design.md).** Cancellable reconnect, stronger response checks, simulated two-device conflicts and local PostgreSQL isolation checks. Quota and retention proposals require approval and implementation. Keep hosted sync disabled.
- **94 — [Shared board interactions](analysis-workspaces.md).** Unified chess replay, drawings, move navigation, flip in training, per-position notes, tap marking and independent analysis from practice and review. The interaction audit follows the requested tasks. Exact Chess.com parity and physical device checks remain open.

## Phases 95–98 on draft PR #16

Development resumed from `06cb78b`. These changes are review candidates. Production synchronization and release remain disabled.

- **95 — Device and storage resilience.** Shared Web Locks, pending-restore notifications, stale repertoire edit checks and single-tab fallback. Tests cover quota injection, interrupted rollback, closing the writer tab, upgrades and repeated transfer. The [iPhone checklist](offline-pwa.md) remains manual. Play retries a transient local database disconnect once and surfaces persistent failures. The intermittent WebKit navigation error has no confirmed cause.
- **96 — Import performance and interoperability.** [History updates](sync.md) serialize per provider, verify archive ownership and handle delayed retries. Scope the library by saved identity. Browse metadata in batches, retrieve originals for replay and export, and support [extended English PDN](checkers.md). [Profiles](library-benchmark.md) cover Node up to 25k and browser storage up to 50k. Live histories and a diverse long-game engine throughput profile remain open.
- **97 — Sync readiness.** [Disposable SQL rehearsal](automatic-sync-design.md) covers isolation, receipts, quotas, reserved deletion capacity and snapshot restoration. Hosted Auth, retention scheduling, cost controls and disaster recovery objectives require explicit approval.
- **98 — [Advanced analysis](analysis-workspaces.md).** Annotated PGN, sibling promotion and pruning, clipboard fallback, repetition-sensitive evaluation and validated history transfer. Current Chess.com shortcut documentation and live third-party round trips remain unverified.

## Proposed continuation

| Phase | Existing foundation | Next acceptance target |
| --- | --- | --- |
| 99 — Whole-history analytics audit | Dashboard totals, rating series, account ownership and signed reports | Reconcile counts by source, identity, both-player matches, duplicate URLs, missing dates and stale reports. Profile incremental queries and long-game analysis. |
| 100 — Personalized curriculum | Current curriculum, goals, due puzzles and recall | Rank sessions using verified evidence, available time and player feedback. Explain recommendations and test sparse histories. |
| 101 — Repertoire weakness detection | Explorer gaps, preparation, recall and bulk weaknesses | Combine repeated deviations, frequency and engine loss with minimum sample sizes. Link evidence to the exact position. |
| 102 — Opening trainer and practice | Guided drills, hints, backtracking and analysis handoffs | Test branching practice and returns to the original task without double-counting attempts. |
| 103 — Progress analytics | Training log, review events and mastery history | Separate practice volume from improvement over time. Test timezone boundaries, transfers and incomplete histories. |
| 104 — Navigation and mobile polish | Shared board, responsive routes, offline worker and tap marking | Complete physical Safari and Home Screen checks, keyboard focus, touch targets and interrupted navigation diagnostics. |
| 105 — Release candidate | Validation, security, browser, benchmark and pilot workflows | Freeze a candidate, test upgrades, offline rollback and backup equivalence. Resolve regressions and document external acceptance. |
| 106 — Authorized release | Existing Pages configuration | Require explicit release approval, a verified candidate and rollback point before merging or deploying. Cloud enablement requires separate review. |

Start with 99–101 so curriculum and weakness detection rely on reconciled account statistics. Continue physical-device and interoperability acceptance independently.

## Phase 99 — initial analytics reconciliation (review candidate)

The dashboard, personal puzzles, bulk analysis and opening explorer now share a standard-chess selection rule. Recognized duplicate provider URLs are counted once in analytical views (canonical stored ID preferred, then stable ID order); anonymous PGNs are not inferred duplicates from moves. Originals and report IDs remain untouched. Games between two selected identities are excluded from personal scores. Dashboard coverage separates verified reports, games without any saved report and games with only unverified reports. Failed attempts without a stored report are not distinguishable from pending analysis. Explorer still requires a valid standard-start opening. Tests and CI must be verified on the new commit; real histories and the remaining Phase 99 analytics, performance and curriculum work are open.

### Phase 99 — performance breakdown (review candidate)

Dashboard groups the reconciled population by account, color, estimated speed, platform/speed/rating band and month. Each group displays outcome counts, verified/missing/unverified coverage and graded-move error rates. The highest-quality verified report per game supplies phase evidence; book and opponent moves are excluded. Small samples, mixed search budgets and heuristic phase classification are explicitly caveated. Phase evidence links to original games and pre-move positions. No persisted failure history or whole-library streaming was added; live imports and long-game profiling remain open. CI on the new commit is required.

## Phase 100 — daily practice recommendation (initial review candidate)

The dashboard offers 5/10/15/20/30-minute estimated plans, balanced or focused on openings, tactics/decisions or endgames. Candidates use current due/new puzzles, verified evidence, observed frequency/loss, review difficulty, overdue time, source-game recency and saved drill recall. Balanced mode rotates categories without exceeding its budget; curated endgames are clearly labelled when offered without personal evidence. Exact puzzle links open the matching exercise; stale links report unavailable instead of substituting another position. Existing review and drill writers remain authoritative. This is a recomputed recommendation, not a durable session or completion tracker; session persistence, feedback and device acceptance remain open. New unit tests and CI validation required.

### Phase 100 — resumable daily practice (review candidate)

Save one active plan locally with fixed exercise IDs and repertoire fingerprints. Reopening the dashboard reconstructs progress from the first matching committed review or drill after the plan start; later attempts do not add completion counts. Curated practice is explicitly self-reported; skipped and unavailable tasks are distinct. Use existing storage coordination and compare the prior serialized plan before updating. No automatic training-minute logging, portable plan backup, in-exercise cursor recovery or completed-plan archive is included. Existing review history remains authoritative. CI on the new commit is required.

The initial daily-plan browser run (`2ee8856`) passed 92 scenarios and failed two because the existing curriculum link selector also matched the new daily-plan link. No assertion was removed: the existing test now scopes the link to the named curriculum region, and the separate saved-plan tests cover reload and committed drill completion. Revalidation is required.

## Phase 101 — repertoire study priorities (initial review candidate)

The opening explorer now ranks recurring decisions at prepared positions across the selected side, speed and opening depth, with a two-distinct-game threshold. Transpositions share position keys; multiple saved lines do not multiply observations. Verified highest-quality reports from successfully indexed games contribute non-book graded counts, serious errors and model evaluation loss. Repeated deviations are kept separate from repeated graded errors (including errors on a prepared move); common uncovered opponent replies are preparation opportunities, not mistakes. Whole-line recall difficulty contributes a small ranking adjustment. Evidence opens exact game plies, generated personal puzzles where available, and saved repertoire drills. No automatic repertoire writes or live engine evaluation. Analysis applies to standard-start repertoire positions; other unprepared decisions remain in the first-gap view. Report loading still materializes saved reports, and ranking is a heuristic. CI and live-history acceptance remain open.

## Phase 102 — exact-line practice recovery (review candidate)

Repertoire practice checkpoints one unfinished exact-line attempt in sessionStorage per tab, including cursor, wrong moves, hints and backtracks. Resume explicitly after reload or navigation; validate the saved move fingerprint and legal decision cursor. Completion uses a stable attempt ID and coordinated idempotent event write; a retry cannot duplicate an identical recorded attempt. Failed writes surface a retry. Show the played notation prefix without exposing unplayed moves. Discover alternative saved replies at the current position (including transpositions), and open them in study mode without awarding recall for skipped moves. Revealing alternatives counts as assistance. Starting a new drill replaces the tab checkpoint; no cross-device or portable draft backup, no guarantee after tab closure, no change to engine trainer or automatic multi-branch scoring. CI required.

### Phase 102 — multi-branch rehearsal (review candidate)

Added an independent, unscored repertoire branch mode that accepts every saved continuation sharing the exact played move prefix, including optional targeted starts from ranked repertoire decisions. It retains full legal history and lets the user backtrack no earlier than the initial decision, request all prepared hints, or explore independently. Opponent policy is most frequent among prepared replies (optional explicit scan of deduplicated account games through the opening cache, first 40 plies), or uniform variation. Unsupported/invalid lines are excluded. Exact-line scoring, paused exact-line checkpoint and daily plan attribution remain separate; branch practice does not create mastery events. Branch runs are not persisted and do not automatically merge transposed paths. CI required.

Browser acceptance on `3507cb0` reported 96 passed, 10 skipped and four failures (both daily-plan scenarios in both browsers timed out selecting labelled controls). Explicit accessible names are now supplied to the two daily-plan selects and branch policy select. Existing assertions remain; the cause and fix require browser revalidation. Branch notation now uses move history rather than PGN headers, including custom starts.

## Phase 103 — matched practice and game trends (review candidate)

Compare the latest 30 UTC dates with the preceding 30. Count distinct valid review/drill event IDs; conflicting duplicates are excluded. Match first attempts by puzzle ID, mode and decision count, or exact line ID and fingerprint. Show active days, matched clean-rate changes and improved/regressed counts. Compare opening outcomes within account/platform/speed/side/opening and serious-error rates within account/platform/speed/side/phase/report budget. Minimum displayed changes require five matched exercises or finished games per period; error rates require five games and 20 graded moves per period. Missing/future dates, unavailable reports, old aggregate-only practice and unscored branches are not inferred. Thresholds are descriptive, not statistical significance. No causal attribution or new persisted history. Also fixes the four TypeScript diagnostics in branch-practice.ts that caused three workflows to fail on `8c25e2b` despite 471 passing unit tests and zero audit vulnerabilities. Full CI required.

## Phase 104 — navigation and puzzle recovery (review candidate)

Mobile navigation uses full-width bounded menus anchored below the header, safe-area padding and 44px links; route selection is exact, menus close on navigation, Escape restores summary focus, and a skip link reaches main content. Personal puzzles checkpoint one unfinished attempt per tab, including legal continuation, cursor, assistance and pending review ID. Resume explicitly against the current verified solution fingerprint; retry an identical committed review without replaying the scheduler. In-flight engine checks are not resumed; recovered alternative paths are locally stored legal lines, not regraded. Starting another exercise replaces the checkpoint. No portable draft backup, guaranteed tab-close recovery or physical iPhone certification. CI required.

## Phase 104A — distance and hands-free practice (initial review candidate)

User-requested use cases: mounted phone while eating, treadmill walking with YouTube PiP, large TV/monitor while standing or walking. Initial implementation extends personal puzzles with enlarged board, optional spoken feedback, legal SAN/UCI/natural English move entry (including system keyboard dictation), opt-in one-shot browser recognition with transcript confirmation, and focused keyboard-style remote navigation (arrows/Enter, H hint, N next). Optional automatic next exercise occurs only after a committed review. No continuous microphone, no automatic speech submission, no new scoring store, no PiP manipulation. Speech and audio mixing are browser-dependent. Physical device and remote checks required. Follow-up before declaring the feature complete: native gamepad input/remapping, streamlined board/controls layout, voice actions and optional push-to-talk/wake controls, speech with noisy/PiP audio, opening drills and local chess vs engine integration, actual iPhone/TV testing. Keep release candidate gated on validation; no production changes.

## Phase 104D — shared TV rooms and phone controllers (proposed)

See [shared TV rooms](shared-tv-rooms.md). User requirements include a television board with independent phone controllers, solo bot games, analysis and multiple local players. Recommended approach: transport-independent authoritative room state; QR pairing; hosted HTTPS room relay for easiest everyday use, with optional LAN companion for internet-free play. Same-device prototype first, no claim of cross-device functionality until tested. Preserve local data and disabled production sync; any external service deployment requires separate approval. No room code or service implemented in this documentation change.

### Phase 104D — extended study controller requirements

The [shared TV room design](shared-tv-rooms.md#controller-surfaces-and-study-workflows) now specifies separate phone/TV presentation, full analysis and review commands, an opening laboratory with branch comparison and bot testing from checkpoints, private guest sandboxes and proposed variations, presenter control and group guess-the-move sessions. Reuse existing workspaces, repertoire, engine, reports and event models. Hide solutions/engine assistance by role and mode at the snapshot boundary. No implementation or service deployment in this documentation-only change.

## Revised controller roadmap (provisional subdivisions)

104B shared semantic commands and capability guards; 104C voice/control integration across activities; 104D physical gamepad and HID mapping; 104E TV presentation; 104F phone controller; 104G opening laboratory and remote analysis; 104H authoritative room protocol and same-device prototype; 104I hosted cross-device pilot (approval required); 104J optional LAN companion; 104K multiplayer study; 104L group exercises; 104M remote checkers. Phase 105 remains the release-candidate gate. These supersede the earlier umbrella label 104D for shared rooms, not the requirements in that design.

### 104B/C — initial shared controls (review candidate)

Shared typed action resolution and dispatch with legal move and per-activity capability checks, position keys, confirmed commands and one in-flight local action. Personal puzzle controls now accept hint/next/resume and explicit review grades via command entry, retaining scheduler rules. Local chess and analysis share the same controls; local chess preserves bot/turn/save gates, analysis uses existing tree navigation and engine toggles. No remote network or gamepad polling. One-shot speech still requires consent and confirmation; no automatic wake word. Prior documentation-only head had a single Chromium branch board detachment failure; added a wait for the expected position before the second move, not a retry of the mutation. New tests and CI required.

### Phase 104D — initial native gamepad support (review candidate)

The shared distance controls can explicitly enable the first connected standard-mapped Gamepad API controller. D-pad cycles legal moves or available semantic actions; bottom face confirms, right resets selection, left requests hint, top switches lists, shoulders navigate previous/next where permitted. Require neutral at activation and position transitions; rising-edge only, suppress simultaneous presses, no held-repeat. Stop on disconnect, hidden page, blur, or unmount; no automatic reconnection. Existing keyboard/HID and touch remain. Custom mappings, spatial board cursor, nonstandard devices, actual Bluetooth hardware and TV testing remain outstanding. Unit tests cover neutral/hold/chord/mapping. No new networking or dependencies. CI required.

### Phase 104E/F/H — shared display/controller and room reducer (initial candidate)

Shared rooms route with board-only presentation, optional hidden phone board, typed/dictated/remote commands, role invitations and revocation. In-memory authority enforces play seats and turns, legal moves, study branches, revision checks, duplicate command receipts, host heartbeat and closure. Same-device BroadcastChannel prototype connects browser tabs; no physical networking in that mode. LAN client contract added, companion server follows separately. Explicit completed game save reuses local library; study rooms remain ephemeral. No QR, bot, engine panel, private guesses or hosted relay yet. CI required.

### Phase 104J — trusted-LAN companion (initial candidate)

Optional Node HTTP companion serves a root-path static build and authoritative in-memory rooms, using same-origin JSON requests. Default loopback binding; explicit LAN binding enables household Wi-Fi clients. Host checks, origin checks, bounded request sizes, room/rate limits, role tokens and revision checks. No CORS, public deployment, TLS, QR generator, account sign-in, persistence of room state, or internet exposure. Browser clients poll at 1.2 s; host inactivity pauses mutation after 30 s. Use trusted Wi-Fi only and the LAN address on host and phones; insecure origins limit speech/clipboard/service workers. Node HTTP integration test added. Real devices/network acceptance outstanding.

### Phase 104G/K — shared opening laboratory and host engine (initial candidate)

Study creation accepts explicit PGN main line or FEN, stripping original metadata. Host can save named workspace copies and selected repertoire lines locally, or open an independent bot test in another tab seeded with the current legal path. Bot mode assigns only the chosen human seat and reserves opposite moves for the host engine. Study editors request live evaluation; host evaluates full legal path locally and publishes up to three bounded legal lines against the current revision. Engine results clear on navigation/moves; competitive/bot room snapshots exclude study evaluations. No private sandbox, group challenges, branch promotion/deletion, annotation commands, clocks, QR or hosted service yet. CI and physical acceptance required.

### Phase 104L — private guess-the-move group challenge (initial candidate)

Host adds up to eight individually invited challenge guests, starts a round from the current study position with an optional legal expected move, collects one private legal guess per guest and explicitly reveals or ends the round. During collection snapshots project only the current FEN, participant/submission counts and the requesting guest's own answer; original tree, engine evaluations, expected move and other guesses are omitted. Return to study restores the untouched tree. No personal training event is recorded. This is a manual challenge, not a curated automatic puzzle queue; trusted-tab transport is not confidential from same-origin scripts, LAN HTTP is not confidential against observers. No public service. CI required.

### Phase 104M — shared English checkers (initial candidate)

Room activity now includes two-player English checkers, using existing mandatory capture, complete jump paths, crowning, turn and result logic. Independent black/white controllers submit complete legal paths; spectators and host display cannot play. Phone supports tap path or typed full PDN move, draw offers/responses and legal draw claims. Completed games save once to local PDN library. No remote bot checkers, clocks, flipped checkers presentation or native gamepad checkers path input yet. Includes correction of FEN seed syntax that blocked the preceding room builds. CI required.

### Phase 105 — initial shared-room release acceptance

Extended browser workflow with an independent-profile LAN suite against the real companion on loopback, using a separate root-path build after the existing Pages tests. Four scenarios cover chess controllers and host reload, private challenge projection/reveal and workspace save, bot response without shared engine evaluation, and checkers draw/duplicate PDN save. Existing test assertions remain. Release remains gated on all CI, real devices, pairing/security review and explicit merge authorization; hosted relay and QR pairing are not complete.

### Phase 105 — local QR invitations

LAN host can display a QR code for an explicitly selected seat or challenge guest. The local fixed-version byte encoder has bounded ASCII capacity, Reed–Solomon parity, format/version data and mask selection. All eight matrices matched independently generated reference matrices for a synthetic invitation. No role URL or token goes to an external QR service. Manual links remain fallback; scanning from a physical TV/phone is not yet tested. The preceding checkers commit passed app validation, audit, benchmark and major-dependency checks; remaining workflows and the expanded LAN suite must finish.

### Phase 105 — collaborative study refinement (candidate)

Private guest variations use a local analysis copy, bounded 40-ply proposal path, explicit submission and host acceptance/rejection. Current parent node and FEN must match on submission and acceptance. Other guests do not receive the proposal. Per-position notes and normalized arrows/squares save with shared workspaces. Challenge snapshots withhold annotations, notes and proposals. Pending proposals are ephemeral and do not record training events. No external service. CI required.

Proposal candidate `0776129`: 499 unit tests passed (2 optional skips), but static checking found six errors and two warnings. Follow-up types annotation/note maps, initializes derived marks after the snapshot, closes textareas explicitly and preserves unsaved note input across unchanged polling snapshots. Revalidation required.

### Phase 105 — spatial and remappable controls (candidate)

Distance controls add optional square-by-square navigation with orientation-aware D-pad/arrow cursor, legal source/destination validation and explicit promotion selection; standard gamepad mappings can be changed with per-action physical button selections, checked for duplicate/required assignments, and stored locally. Existing move-list input remains default. Added distance controls to exact-line repertoire drills and endgames, preserving hints, backtrack, completion and existing score rules. Does not yet provide spatial cursor on the shared TV itself or native support for nonstandard controllers. CI and physical device testing required.

### Phase 105 — two-stage hands-free commands and activity coverage (candidate)

Optional bounded voice sessions use repeated one-shot recognition, explicit consent, a `chess` prefix and a separate `chess confirm` utterance; pending intents are invalidated on position changes and rechecked at dispatch. Stop/cancel phrases, ten-minute maximum, focus/visibility/permission/error/silence stop conditions. Speech output pauses recognition and resumes afterward; browser permission and audio behavior are device-dependent. Added shared distance controls to opening trainer, branch rehearsals, beginner lessons and read-only game review. Existing handlers retain scoring and mutation authority. No continuous wake-word service, no arbitrary speech execution. CI and device testing required.

### Phase 105 — presenter and opening laboratory refinement

Separate presenter invitation controls TV layout and orientation, including notation, analysis and side-by-side study positions. It cannot move in competitive play or receive host tokens. Study PGN import retains explicit annotated variations while removing headers; annotated export and workspace save are explicit. Host branch promotion/deletion reindexes metadata through existing study logic, disallows pending proposals and increments tree generation to invalidate old private drafts. Study editors may deliberately extend an available engine line. Bot tests can reset to the original seed with distinct game epoch IDs. No clock/tournament adjudication or public hosting enabled. CI required.

### Release stabilization

The prior collaborative build passed 112 Pages browser tests; its LAN suite passed eight and failed the last two WebKit scenarios at room creation after reaching the companion's eight-room limit. The suite now explicitly closes each room; the server reuses closed-room capacity only when required, retaining the current limit and never evicting active rooms. A unit/integration assertion covers the full-capacity path. Also corrected the opening trainer's nullable status text, selected imported PGN main-line end, compare layout mark toggling, and stale spoken-feedback completion callbacks. All changes require candidate CI.

### Phase 104I — optional configured HTTPS pilot (candidate)

The room companion supports explicit TLS configuration with a trusted certificate, hostname allowlist and a separate 32+ character creation key (environment variable). Secret comparison is constant-time, guest links contain no creation key, and the client distinguishes secure invitations from trusted HTTP LAN. Added global and per-client request bounds, connection cap, strict UUID access validation and an ephemeral-certificate HTTPS integration test. The static Pages app remains unchanged in hosting; no actual remote service has been deployed. Deployment security review, certificate management, abuse monitoring and physical cross-network acceptance are still gates. CI required.

### Final candidate acceptance additions

Synthetic browser coverage now exercises directional selection (including black orientation), remapped gamepad confirmation, held-button prevention, and staged voice confirmation with stale-position/focus-loss guards. HTTPS creation probes the companion protocol before transmitting a creation key and rejects redirects. Static hosting alone cannot create HTTPS rooms. Physical acceptance, final-head CI, live imports and explicitly authorized release remain open; see [release stabilization](release-stabilization.md).

### Phase 105 — companion startup and physical acceptance follow-up (candidate)

A separate review branch based on `78bfc0d` hardens CLI startup without changing the active release candidate: reject unknown/duplicate flags, missing values, non-decimal or out-of-range ports, invalid bind hosts, incomplete TLS flags and missing/out-of-range creation keys. Add help output and focused parser tests. The [Windows quick start and physical test record](shared-tv-rooms.md#windows-quick-start-and-release-acceptance-candidate) document trusted-network use and role, input and device acceptance. Tests require CI on this follow-up; physical acceptance and hosted deployment remain unverified. No merge, production sync or deployment.

The [release acceptance register](release-acceptance.md) defines required evidence and blockers for the local-first release and separate hosted-service decisions. The isolated parser passed strict compilation and 27 assertion checks against the verified source blob; integrated Node 24 CI and physical checks are still required.

### Phase 107 — local saved-study recovery (candidate)

Shared-room creation can explicitly load an existing local analysis workspace, prepare a checked annotated PGN, and reopen it as a fresh study at the exact selected legal path and saved orientation. Existing workspace validation, size limits, and an equivalence check over the entire tree prevent silent changes to variations, glyphs, introductions, notes or drawings. Workspace-level notes, identifiers and source headers are excluded. Creating the room deliberately shares the position notes, drawings and moves with its invitees. All room and role credentials are new; the original workspace stays untouched. Supported by same-device, LAN and configured HTTPS creation, subject to existing transport limits. No restoration of old guest credentials, active challenges, pending proposals, live engine work or competitive games. No automatic persistence of the server's authority or crash-recovery guarantee. Four domain tests and an independent-profile LAN recovery scenario added; final-head CI and device testing required.

### Phase 107 — unfinished game checkpoints (candidate)

Host can explicitly download a versioned JSON checkpoint for an unfinished standard-start two-player chess or English checkers room. New room creation accepts a size-limited file, reconstructs every position from legal moves, retains the original move history and board orientation (including repetition context), and issues fresh room/seat credentials. Pending draw offers, old invitations, clocks, old room identifiers and completed results are not transferred. The file is not an authoritative snapshot or a saved completed game; keep it private if the move history is private. Close the old room before resuming to avoid divergent sessions. This is manual recovery from the last confirmed revision, not automatic crash persistence, and does not merge competing histories. A fresh room has a new identity and revision counter. Domain and independent-profile LAN tests added; final-head CI and physical acceptance required.

### Phase 107 — opt-in automatic local checkpoint (candidate)

A two-player host may explicitly enable one automatic unfinished-game checkpoint per browser origin. Each newly confirmed revision updates the checkpoint, preserving full legal history without storing invitation tokens. Pause retains the last saved revision; closing an unfinished game retains it; a confirmed completed game removes its checkpoint. Replacement of another room's checkpoint requires confirmation. Recovery loads the local record into fresh-room creation, not into the old authority. Use a single host tab (localStorage is not a transactional multi-host lock), the same browser profile and origin; cleared site data, storage failure, or a host disconnected before a move was confirmed can limit recovery. Keep an exported file for independent backup. Storage errors are visible; no cloud sync, automatic server restart, host migration or same-identity room restoration. Four focused tests and LAN browser coverage added. The lost-response test harness now injects a fetch fault before startup and explicitly checks the successful first server response, avoiding the earlier WebKit interception failure (run 49023389767: 13 LAN passes, one failure; zero intercepted requests in the failing scenario). Final-head CI required.


### Phase 107 — durable two-player LAN authority (candidate)

The optional `--state-dir` startup flag enables private server-side persistence for two-player chess and checkers on trusted HTTP LAN only. The authority persists legal history, original room identity and role credentials, draw state, orientation, revisions and recent duplicate-command receipts before acknowledging accepted commands. Restored rooms pause until the host reconnects; the existing host inactivity expiry remains. Single-writer lock, separate canonical private directory, bounded checksummed file, validated recovery, flushed temporary replacement and fail-closed writes are implemented. Startup refuses corrupt state or a concurrent lock. Tests cover preserved authorization/receipts, chess/checkers state, real HTTP restart, persistence failure, and startup validation. Normal shutdown releases the lock; abrupt termination requires operator verification and stale-lock removal. Windows ACL and power-loss acceptance remain outstanding. No encryption by the app, network-filesystem support, durable study/bot rooms, hosted persistence, automatic host migration or production deployment. See [persistent LAN setup](shared-tv-rooms.md#optional-persistent-two-player-lan-rooms-phase-107-candidate). Integrated CI and physical acceptance are required.


### Phase 108 — personal puzzle handoff to shared training (candidate)

A selected verified personal puzzle can be exported as a host-only, versioned single-move exercise. The file carries the normalized FEN, legal stored recommendation, moving-side orientation and generic prompt; no personal game IDs, account names, engine scores, review events, original played move or complete PV. Import into a fresh shared study on the TV companion, add guests and explicitly start private guesses. The answer is not included in the creation request, is concealed in the host input and is passed to the authority only when starting the challenge. Participants see the answer only after host reveal; results compare with the recorded move, not necessarily the only correct chess move. The host must keep the exercise file private. No automatic grading of personal reviews, multi-move group exercises, timed contests or shared puzzle queues are introduced. Domain and independent-profile LAN browser scenarios cover validation, minimal disclosure and reveal. Final-head CI and physical acceptance required.

Validation evidence: candidate `1c4a2ac` passed all six workflows, including [browser acceptance 49024523278](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49024523278) (118 core passes, 10 intentional skips, 20 LAN passes). This verifies the corrected lost-response fixture and the automatic checkpoint scenarios on that commit. Server-side durability candidate `50b107f` passed [application validation 49025152467](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49025152467) (92 test files passed, two skipped, zero Svelte errors/warnings); remaining workflows require review. These results do not certify later commits or physical devices.


### Phase 108 — continuous group exercise queue (candidate)

Export up to 30 distinct normalized positions from the current filtered personal review queue, preserving its order and excluding source game IDs, personal results, review events and scores. Import the bounded host-only JSON queue into an existing study room with invited guests. Start a selected exercise, collect independent guesses, reveal the recorded recommendation, and advance directly to the next exercise using the same room and invitations. The authority validates the imported position and legal answer before accepting each exercise and keeps its solution private until reveal. External exercise positions are temporary: the underlying tree, notes, drawings and orientation are preserved. Engine evaluation is disabled during challenges and must be re-enabled explicitly afterward. A new challenge clears old guesses; only the host may advance after reveal or end. Queue files contain answers and must stay with the host. The host queue itself is tab-local and not automatically recovered on reload; no personal scheduling, multi-move group scoring, durable group rooms or public hosting is introduced. Added domain tests and a two-exercise independent-profile LAN acceptance case. Integrated CI and physical device testing remain required.


### Phase 108 — ordered opening and tactical group drills (candidate)

A selected repertoire line exports up to 30 distinct prepared positions for the selected side, in recorded order, excluding private line names, notes and recall history. A personal puzzle continuation exports up to three successive decisions from the validated stored solution. The next round includes the recorded move and opponent reply, regardless of earlier guesses; this is sequential group recall, not an individually branching multi-move puzzle. Repeated tactical positions are rejected; repeated repertoire positions are deduplicated. Import these host-only files through the existing group queue controls. Scores compare against the selected prepared move, not every valid alternative. No personal grades or scheduler changes. Tests cover exact side, legal order, invalid input, opponent reply and transfer round trips. Aggregate group scoring, independent multi-move solving, hints and durable queues remain open.

### Phase 109 — portable historical game review (candidate)

My Games can explicitly export the selected chess game's legal main line, exact replay ply and orientation without original PGN player names, source IDs, URLs, comments or review metadata. Analysis can export its full current tree, selected path, orientation, position notes and drawings; workspace-level notes, source headers and identities are excluded. The versioned bounded JSON review transfer is validated using the existing loss-checked study recovery pipeline. It works across browser origins and through the trusted LAN companion. Import on the Rooms page and create a fresh study at the exact position; the invited editor or presenter can navigate the game using existing phone controls and distance actions. No automatic transfer of the entire library, private engine reports or account access; checkers review, remote library search across origins and selecting successive historical games within one room remain open. Added domain and independent-profile browser coverage. Integrated CI and physical acceptance required.

Prior validation: durable two-player authority candidate `50b107f` passed all six workflows, including [browser acceptance 49025152422](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49025152422). Group queue candidate `ee285ab` passed application validation, large library benchmark, security audit, dependency experiment and sync pilot; browser acceptance still pending at the time of review. These results apply only to the recorded candidates.


### Phase 110 — casual timed two-player chess and game endings (candidate)

Two-player chess seats can resign, offer a draw after a move has been played, accept or decline an opponent's offer, or decline by moving. Host, spectators and presenter cannot resign or accept on a player's behalf. Completed games store their result and explicit termination reason in PGN, and durable authority recovery validates agreement/resignation outcomes and pending offers.

Fresh two-player chess rooms optionally use a Fischer clock (1–180 minutes per side, 0–60 seconds increment). Host starts/pauses the current player's clock; accepted legal moves alone earn increment and switch the running side. Authority wall-clock elapsed time is charged, not client timestamps; duplicate receipts cannot earn increment twice. A disconnected host pauses at the existing 30-second inactivity deadline. A flag fall stops movement and requires the host to rule opponent win or draw, taking mating possibility into account; no automatic full FIDE adjudication is claimed. No clocks for bot, study or checkers. Displays show sampled authority readings (existing 1.2-second polling), not guaranteed real-time millisecond precision. The clock does not compensate for network latency, forward wall-clock jumps, or suspended browser authority. It is for casual trusted play, not rated or tournament use.

Persistent LAN authority stores clock transitions before acknowledgement and refreshes durable balances on periodic requests (five-second save threshold for timed rooms). Restart preserves the last persisted balances, pauses running clocks, requires host reconnection and explicit restart; downtime is not charged and time since last persisted sample can be lost. Portable manual/automatic game checkpoints restore moves only as untimed games. Delay/Bronstein clocks, multi-stage controls, independent arbiter role, precise monotonic transport time, automatic mating-possibility adjudication, uninterrupted timed play while host disconnects, and physical clock acceptance remain open. Unit and independent-profile LAN tests added; final integrated CI required.


### Phase 111 — sync pilot recovery and concurrent-tab isolation (candidate)

Added explicit read-only inspection of a pending repertoire mutation against its current owner-scoped cloud record. Only a valid newer revision can become a persisted inspected conflict; missing, unchanged, regressed and wrong-owner data do not clear the pending operation. No inferred acknowledgement or automatic resubmission. The user compares and chooses the cloud projection or rebases the queued value. Pilot UI operations use a nonblocking per-account Web Lock, and authenticated fetches have a bounded timeout. See [sync design](automatic-sync-design.md#phase-111--conservative-recovery-of-uncertain-pilot-operations-candidate). Tests cover exact inspection, lost response and same-origin tab contention against the simulated service. No live service changes or production sync. Automatic bidirectional sync and additional record adapters remain open.

### Phase 112 — safer backup transfers (candidate)

Added an optional read-only preflight merge preview to Backup & Restore. The same planner drives preview and committed restore: counts new records, retained IDs, orphan/incompatible reports, conflicting study sessions and settings actions. Restore revalidates and recalculates against a fresh snapshot. Existing IDs remain unchanged; no new schema or cloud upload. Local settings edits reject changes observed during preparation. Added domain and browser tests; integrated CI required. See [restore](restore.md#phase-112--preflight-merge-preview).


### Phase 112–113 — backup preview fix and local startup (candidate)

Corrected the explicit boolean type in the coordinated backup preview callback after candidate b2693ac failed three workflows at Svelte type checking. Both dependency audits in the failed security workflow reported zero vulnerabilities; rerun the complete gates before calling the candidate verified.

Added room:start: one command rebuilds the local-first root-path application with cloud pilot configuration disabled and launches the existing companion. Loopback is the default; trusted LAN and private game persistence require explicit flags. Validates arguments, requires Node 24 and installed locked dependencies, and stops on build failure. Existing direct room:lan remains available. Added parser tests and a Windows CI build/start/HTTP smoke job. See [startup documentation](shared-tv-rooms.md#phase-113--one-command-local-startup). This is not an installer, service, firewall configurator or deployment; physical network acceptance and final integrated CI remain outstanding.

### Phase 114 — feature coverage audit and HTTP LAN data transfer (candidate)

See [feature audit](feature-audit.md) for the original requirement inventory, implemented workflows, verified evidence and remaining scope. The audit identified that ordinary LAN HTTP may lack Web Crypto subtle, preventing a host from exporting its local library. Added a separately labelled, explicitly confirmed plain JSON backup without checksum for that context. Encrypted operations and supplied checksum/report fingerprint verification still fail closed and report the missing capability; no weakened digest fallback or silent downgrade. Added simulated browser coverage. The Windows launcher candidate de86c0d passed both application validation and its actual Windows startup smoke job, plus four other workflows; browser acceptance pending at inspection. Final integrated checks and physical acceptance remain required. No production changes.

### Phase 115 — release rehearsal and operator gates (candidate)

Added an independent browser acceptance job that rebuilds the pinned previous beta (2bd7da2) and current candidate from their respective lockfiles and switches them on one disposable loopback origin. Real service-worker update and rollback, exact build identity, original record preservation, duplicate restore and a compatible additional game are exercised with synthetic data in Chromium and mobile WebKit. The fixture includes fingerprinted reports, annotated workspaces, repertoire, progress and settings. Failure traces and redacted evidence are retained separately. This does not test rollback of newer incompatible records or physical devices. Updated About privacy wording to distinguish local library processing from explicitly shared room data. See [release acceptance](release-acceptance.md#phase-115--same-origin-upgrade-and-rollback-rehearsal-candidate) for the final operator sequence, blockers and rollback boundary. Latest integrated CI, physical acceptance and explicit production approval remain required; no deployment or production sync.

### Phase 108 follow-up — group training session summaries (candidate)

The study-room authority now retains the latest 100 revealed challenge rounds, including ordinary group guesses and imported exercise queues. Only the host's authenticated view receives aggregated guest counts: invitations, submissions, matches to the recorded answer, different legal answers, unscored submissions and missed rounds. Guest names are unique within a room; removed guests remain represented for their previously revealed rounds. Cancelled/unrevealed rounds do not count. Replayed reveal receipts do not double count. Older rounds are omitted with an explicit count. The host can download a versioned JSON aggregate without credentials, positions or individual moves, and explicitly reset between challenges. The totals survive a host reload while the LAN authority remains live, but not server restart or destruction of a same-tab authority. The host UI may be visible on a shared TV; host-only authorization is not a guarantee of visual privacy. No personal grades, review events or scheduling are modified, and a different move is not necessarily wrong. Added unit coverage for aggregation, bounds, authorization, cancellation and duplicate receipts; extended the existing two-exercise LAN test for totals, export, reload and reset. Final integrated CI required. Independent branching solutions, durable study authority, hints and automatic cross-device library sync remain open.

### Shared training follow-up — authority-controlled group hints (candidate)

For a private-guess round with a recorded legal recommendation, the host can explicitly reveal its starting square once, before all guests submit. Both ordinary and external queue rounds support the same hint. Guests cannot trigger hints; no destination, promotion choice, full answer or other guest guess is disclosed by the hint message. In positions with few legal moves, a starting-square hint may make the answer obvious. No hint exists for an unscored question; hint state resets for each new round. The authority records whether a submission was received after the hint, rather than assuming an individual used or saw it. Host-only aggregate export includes hinted-round count and after-hint submissions, separate from matching scores. No personal grade or scheduler changes. Added unit cases for role enforcement, replay, no-answer/all-submitted/revealed boundaries, and pre/post-hint submissions; extended the existing queue LAN browser scenario. Integrated CI required. Hints are shared rather than private, with text display rather than a board highlight. Independent branching solving, durable group training and remote library browsing remain outstanding.

Verification update: HTTP backup/audit candidate 2675904 passed all six workflows, including [browser acceptance 49030010589](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49030010589). Release rehearsal candidate 00a1afe passed application validation, benchmark and major dependency experiment; remaining workflows were still pending at inspection. Group summary and hint candidates require their own integrated evidence.

### Shared training follow-up — resumable host exercise queues (candidate)

The host can explicitly remember the loaded exercise queue in this tab's session storage (one bounded slot, including recorded answers, no invitation credentials). A validated random queue identifier and index accompany each queued exercise start and are returned only to the host by the live room authority. After refresh, recover only for the authenticated same-room host; use the confirmed cursor rather than inferring the active exercise from a position or advancing on an unconfirmed command. A mismatched active challenge blocks queue advancement until return to study. Replacing or forgetting the remembered file does not change the active room. The optional session checkpoint is not encrypted or part of a backup; use a private browser and keep the original queue file separately. Browser session restoration or duplicated tabs can preserve session data; it is not a security boundary. Server restart, closed room, cross-origin/device recovery, and independent branching solutions remain outside this implementation. Unit validation and expanded LAN browser reload coverage added. Integrated CI required.

### Physical-device feedback — bot resignation and interactive opening explorer (candidate)

Windows user successfully built and started candidate 2675904 using Node and the direct tsx loader on port 4190. The earlier npm/tsx wrapper silently exited under the user's Node 26 setup; the branch scripts now use the direct loader, matching the Windows smoke invocation. Node 24 remains required for room:start. The physical tester requested resignation against a bot and a movable opening explorer. Local chess computer games now offer confirmed resignation, cancel outstanding bot results, store the final result and PGN termination, and restore a resigned game as completed without allowing undo. The Play page shows the latest named opening when available; new local IDs use the existing LAN-compatible random helper. The Opening Explorer now supports legal free moves for both sides, catalogue-position identification (distinguishing exact vs last named position), named continuation counts, retained branches, back/forward/start and promotion, orientation and analysis handoff (up to 40 plies). Mobile places the board above the catalogue. Counts describe catalogue lines, not game popularity or evaluation. Existing Analysis remains available. Browser regression tests added; integrated validation pending. This does not yet add resignation to shared-room bots or checkers. No deployment.

### UX track — task-oriented product redesign

Physical iPhone/Windows LAN pairing succeeded after switching the test server from browser-restricted port 4190 to default 4180. Feedback identified board-originated page scrolling and an oversized host control panel. Compact room controls and opt-in viewport-locked focus mode were implemented; physical layout acceptance remains open. Candidate d353f4c passed five workflows and the ordinary browser job; mobile WebKit same-origin rollback rehearsal still fails. Candidate d339815 passed five workflows, browser acceptance pending at inspection. See [product UX and information architecture](product-ux.md) for source references, route audit, primary/secondary view contracts, cross-task flows, and UX-1–6 acceptance criteria. UX-1 replaces the home tool directory with four primary activity links and a small library section; existing paths and global navigation are unchanged, and the complete directory remains available in a collapsed disclosure. New browser regression added. Later work will introduce common board shell and tabbed panels, contextual handoffs, separate setup/active play/training views and role-specific shared-room surfaces. No data or protocol migration in UX-1, no production changes. Integrated validation and physical acceptance required.


### Optional Lichess study transfer — isolated follow-up

Owner requested a complementary Lichess study workflow. Add local bounded original-PGN packs and explicitly authorized private-study creation; preserve the master library, original evaluations and statistical scope. See [study transfer](lichess-study-transfer.md) for limits, receipt and remaining reconciliation/analysis tasks. Synthetic tests authored; live API and device acceptance pending. Keep release candidate c123b05 unchanged until review.


### 15 December 2026 · Daily release split

Prioritize committed local saves, WebKit origin loss, Stockfish startup and upgrade recovery on release/daily-recovery. Keep tactical play, filtered statistics exports and private library validation on development/reliability. See [evidence and next gates](reliability-handoff.md).
