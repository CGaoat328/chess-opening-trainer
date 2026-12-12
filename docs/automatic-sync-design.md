# Automatic sync design — not implemented
The existing encrypted backup is the portable baseline. Automatic sync must not use GitHub as personal data storage or require Chess.com/Lichess credentials.
## Proposed architecture
- Browser IndexedDB remains the local working database and continues to work offline.
- Use an authenticated private storage service, separate from static hosting. One user can have multiple device IDs. Access rules must restrict every operation to the signed-in owner.
- Sync individual versioned records rather than replacing a whole database snapshot. Track server revisions, an outbox, acknowledged changes and deletion tombstones. Compare base revisions before writing. Retry network failures idempotently.
- Keep original imported game IDs and PGNs immutable where possible. Local recorded games may be edited; divergent moves require explicit conflict resolution, never last-write-wins silently.
- Repertoire notes and lines may conflict across devices. Preserve both versions until the user resolves them. Training reviews need event IDs so repeated sync does not inflate attempts; the existing aggregate-only scheduler cannot be safely merged by adding counts.
- Engine reports are immutable by game signature, engine version and search budget; prefer a valid higher-quality report for exercise generation. Large reports should sync in bounded batches. Derived opening caches stay device-local.
- Account identities and board preferences need separate user/device scope. Secrets and API tokens never go into backups or remote records.
## Required before implementation
Select storage and authentication provider, confirm access controls and data retention, create a private schema, and test two-device conflict handling, interrupted uploads, sign-out, offline writes, quota exhaustion and migration from backup. Use a development environment with synthetic games first. No cloud database or authentication service has been provisioned.
