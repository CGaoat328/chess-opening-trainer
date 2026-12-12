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

## Priorities after review

1. **Release gates.** Recheck runtime audit, static output, both browser projects and offline upgrades. Complete physical iPhone Safari and Home Screen testing, including airplane mode, engine loading and backup recovery. See [release history](release-stabilization.md).
2. **Import resilience.** Exercise interrupted and rate-limited history updates with authorized accounts, then measure browser storage and responsiveness on diverse long games. The [synthetic benchmark](library-benchmark.md) measures processing and sampled heap. Browser tests verify persistence separately.
3. **Checkers decisions.** Specify repetition and no-progress rules, automatic versus claimed draws, and resume/undo behavior. Collect target PDN dialects and examples before extending beyond standard-start full paths. Decide how to handle variations and custom positions.
4. **Cloud decisions.** Confirm owner scope, retention, deletion, quotas, cost limits and conflict policy for each additional record type. Verify the SQL isolation suite in an approved disposable project before enabling any live pilot. The mocked browser suite cannot verify database policies.

Per-move text notes and exact mouse modifier parity remain possible analysis work. No priority or acceptance criteria were supplied for them.
