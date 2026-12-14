# Device transfer and future synchronization
See [backup compatibility and interrupted recovery](restore.md) before transferring records between versions.

Encrypted backup files can be moved using a private cloud folder, AirDrop or other file transfer. They use Web Crypto AES-256-GCM with random salt/nonce and PBKDF2-SHA-256 (600,000 iterations). Passwords are not stored. Forgotten passphrases cannot be recovered.
This is manual transfer, not automatic cloud sync. The backup merge keeps existing IDs, so edits/deletions to existing records do not propagate. Do not treat it as bidirectional synchronization.
An isolated [Supabase repertoire pilot](automatic-sync-design.md) exists for development. For wider rollout, verify authenticated per-user storage, private access rules, deletion tombstones, per-record revisions, conflict handling, versioned report fingerprints, and resumable upload/download. Do not put personal records or service credentials in the public GitHub repository.
Import checkpoints remain device-local and are intentionally excluded from backups: a recipient might not have every imported game. Chess.com updates revisit the two newest archives; Lichess uses a seven-day overlap plus a full correspondence scan. Use full rescan to recover older omissions. Existing original PGNs are retained, not replaced by upstream changes.

## Phase 89 — resuming public history imports

Select the same platform and username, then **Update history**. This is a one-way download. Progress is device-local. A batch contains up to 100 records and the importer waits for its IndexedDB transaction before advancing. Cancellation can finish the current transaction. A retry may revisit a boundary record and counts only the current attempt. No automatic background imports run.

- Chess.com records a month only after all its batches succeed without missing PGNs. Interrupted months replay from the beginning. Full rescan invalidates old completion flags for the planned months, so a failed rescan can continue via Update history.
- Lichess requests ascending creation dates and records a timestamp one millisecond before a committed boundary. Missing, out-of-order or unusable timestamps prevent further cursor advances in that stream. A normal completed import returns to the seven-day overlap. Incremental and resumed runs rescan correspondence before advancing the completed time. **Full rescan** discards the cursor and starts over.
- Reselect the same PGN file to resume. For files over 100 records the app stores the committed offset under a digest of the decoded text. A different digest starts fresh. Successful completion removes that marker. This still reads and splits the full file in memory. PDN remains atomic per file.

Use Full rescan after restoring an incomplete library or if a platform later corrects its history. Avoid simultaneous updates of the same account across tabs. The device checkpoints have no cross-tab lock. If browser storage is exhausted, free space before retrying and keep a backup.

## Phase 96 import audit

The [Lichess export definition](https://github.com/lichess-org/api/blob/master/doc/specs/tags/games/api-games-user-username.yaml) describes an NDJSON stream with pgnInJson, ascending date sort and a millisecond since filter. No numbered pages are needed. Invalid UTF-8 fails the stream and late disorder withdraws a tentative resume boundary. The seven-day overlap and correspondence pass cannot guarantee coverage of every delayed result. Use Full rescan for reconciliation.

Chess.com uses the monthly archive index. Validate every URL against the requested account before advancing checkpoints. The two latest months remain eligible for updates. Per-platform Web Locks serialize downloads across cooperating tabs. Retry HTTP 429 and server errors twice, honoring seconds or HTTP dates. Absent delays default to one minute. For delays above five minutes the current run stops without retrying early. Network interruption leaves committed batches available for Update history. Neither service was queried for player records. The Chess.com docs host was inaccessible.

Choose a saved identity in My Games to scope the library, opening results and filtered exports to that player and platform. A deliberately unscoped identity still includes every source. The dashboard retains its existing combined summaries. Choosing an identity does not change stored ownership or game IDs.
