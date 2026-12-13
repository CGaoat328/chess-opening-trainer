# OpenChessTrainer contributor guide

Read [the roadmap](docs/roadmap.md) for current work and [architecture decisions](docs/architecture.md) for constraints. Check branch, status, recent commits and relevant tests before editing. Keep unrelated changes intact.

## Product experience and scope

Before adding a feature or substantially redesigning a screen, read [the owner review register](docs/product-requirements.md), [foundation audit](docs/foundation-audit.md), [workflow acceptance plan](docs/workflow-acceptance.md) and [product UX](docs/product-ux.md). The register is a draft, not permission to implement every proposal. Preserve the upstream trainer and current working functionality; prefer integrating into an existing workflow over adding destinations. Prioritize the agreed user journeys, board stability, clear hierarchy, comfortable play, actionable statistics and contextual position cards. Separate setup, active activity, results and maintenance. Keep game rules, original records, session authority and recovery independent of presentation.

For material UX work, compare current rendered behavior and references before editing. Use a reversible prototype or integration branch, capture representative desktop/mobile screenshots, test the whole journey and record what remains unverified. Do not mark a milestone complete just because CI passes. Distinguish owner-stated needs, proposed priorities and owner acceptance; obtain owner review for material scope decisions. Do not add speculative features or new dependencies merely to continue a numbered phase. Release and sync remain separately gated.

## Development

- Use Node 24 and npm with the committed lockfile. Run `npm ci` in a fresh checkout. The postinstall script copies the local Stockfish worker and WASM. Run `npm run dev` for interactive work.
- Keep domain logic and validation in typed modules under `src/lib`. Keep route state and UI in Svelte 5 components. Reuse the shared chess board, rules, engine and CSS variables. Follow nearby formatting and use accessible names on controls.
- Keep browser APIs behind lifecycle hooks or browser checks. Resolve static links through the shared base. Check both root and Pages builds when changing routing, engine assets, manifests or caching.
- Keep original records and IDs stable. Validate imports and backups before mutation. Await committed writes before recording progress. Test duplicate, cancellation and retry paths.
- Use synthetic fixtures. Keep credentials, private histories, backups and generated reports out of Git. Keep production sync off. The pilot tests use a simulated server. Never use production data for development.
- Update relevant feature notes and the roadmap with verified behavior, test boundaries and outstanding work. Keep commits focused. A push to main triggers Pages deployment. Keep review changes on a feature branch until release is authorized.

## Verification

1. Run focused tests while developing, for example `npm run test:unit -- --run src/lib/personal-history`.
2. Run `npm test`, `npm run check` and `BASE_PATH=/chess-opening-trainer npm run build` before review. Inspect the logs for framework messages as well as errors.
3. Run [browser acceptance](docs/browser-testing.md) for user-facing or framework changes. Exercise both browser projects and the disconnected-origin case. Use [the benchmark](docs/library-benchmark.md) for import and indexing changes.
4. After dependency changes run `npm audit --package-lock-only` and repeat with `--omit=dev`. Review lockfile changes, peer requirements and deployment output. Avoid forced upgrades.
5. Inspect `git diff --check` and the final file list. Distinguish local tests, GitHub checks, live-service checks and physical device acceptance in the review notes.
