# WebKit investigation — Phase 5H

Reference candidate 9f6b9c0810cc047aea8789540dd34a9d86262be1. Release HOLD.

## Observations (not established causes)

- [Upgrade artifact 16859622011](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211323/artifacts/16859622011): upgrade old 7d7f4e5 → 9f6b9c0 returned HTTP 200 from service worker with build header next; first open reported active worker and only next cache. Rollback first navigation returned HTTP 200 from service worker with header next, not old; first open and failed open after footer timeout still reported active worker, installing worker, no waiting worker, and both version caches. The expected old footer was absent. Waiting-state polls had passed earlier, but the snapshots disagree with them; that does not establish why.
- [Offline run 49499211296](https://github.com/CGaoat328/chess-opening-trainer/actions/runs/49499211296): saved-move reload 5/5; engine/navigation 2/5. Three failures on cards, curriculum, backup after checkers persistence/reload; WebKit internal navigation error and timeouts. Downloaded nested traces in artifact 16859915854 could not be opened as ZIPs; use job logs and error contexts rather than inventing trace evidence.
- Legacy worker uses the same batch cache.addAll installation and old activation logic. Current candidate cannot change legacy worker code without changing the pinned comparison build. Keep old SHA unchanged.

## Experiment

Retain the original exact acceptance journeys and no-retry requirements. Add a matched control with the same book fetch, checkers save/reload and subsequent hard navigation but no Stockfish startup. Repeat independently five times on mobile WebKit. Compare only after exact-head results; even 5/5 is limited evidence, not proof of cause. Both proxies now expose bounded test-only HTTP evidence (phase, path, method, completion/closure, status and time). Attach install and first-open evidence to upgrade tests and disconnected-origin attempts to offline tests. No request bodies, credentials, query parameters or personal data are captured. Diagnostic endpoints are only in disposable localhost harnesses, never in production.

Interpretation: if both fail, investigate navigation/cache/transport rather than assuming engine memory; if only engine scenario fails, inspect resource lifecycle and memory pressure. If rollback HTTP shows unfinished or failing old asset requests, inspect installation/transport; if all succeed, investigate browser worker state and cache commit/activation. Preserve version/footer/data assertions; do not force skipWaiting, clear caches, change legacy comparison, loosen gates or relabel a failed run as pass.

No production service-worker change in this pass. No physical device, hosted preview or live account evidence. Follow [release gate](v1-release-gate.md).
