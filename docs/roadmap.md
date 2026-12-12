# Development roadmap

See [contributor guidance](../AGENTS.md) and [architecture decisions](architecture.md).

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

## Recommended next batch

1. **95 — Release and recovery acceptance.** Test Safari and installed iPhone upgrades, offline engine startup, touch gestures, low storage and real process interruption. Exercise concurrent writers on separate tabs and compare restored IDs and content with originals.
2. **96 — Interoperability and scale.** Obtain representative third-party PDNs and check them against the official specification. Exercise authorized public account imports, throttling and browser memory on diverse long games. Profile cold opening indexing before changing caching.
3. **97 — Sync release gates.** Rehearse migration and rollback in an approved disposable Supabase project, including actual auth, RLS, owner quotas, expiry, erasure and cost limits. Keep production disabled until approved.
4. **98 — Analysis workflow.** Test physical touch and external keyboards, then consider exporting annotated PGN variations and carrying full history into exploration for repetition-sensitive analysis.
