# Backup compatibility and recovery

The first portable schema (352a280) already required games, repertoire, reports, progress and accounts. Keep v1 IDs and content intact. Absent later optional sections mean no changes to those stores. Extra fields in v1 may be ignored by older readers. Unsupported schema versions fail before merge. Upgrade the receiving app first, especially for PDN records. Newly exported JSON carries a SHA-256 checksum for accidental changes. Legacy JSON without it remains readable. Only passphrase encryption authenticates the file.

Restore validates the complete input and prepares the missing records and merged settings before publishing. A Web Lock serializes cooperating restores. IndexedDB transactions cannot span the four databases and local storage. A temporary IndexedDB undo journal plus a local startup flag protect the merge. A failed merge reverses matching additions and settings. If rollback itself fails, reload after freeing space without clearing site data. Startup checks the journal before mounting the route. Deleting the journal is the commit point.

Allow space for the file, journal and restored copies. Close other tabs and stop training or importing first. There is no isolation from an older app or an independent writer in another tab. Concurrent changes to a restored value are preserved if different. Do not clear site data during recovery. Export a private copy before upgrading. Keep the original file for rollback to a compatible app.

## Phase 95 coordination

Exports, restores, recovery, game imports and local saves, report writes, review events and progress, named workspaces and repertoire writes share the origin's oct-restore-v1 Web Lock. Transactions and connections finish within the lock. Repertoire changes also compare the displayed updatedAt before replacing or deleting. IndexedDB itself serializes schema upgrades. Connections close on version change. If an older tab blocks migration, close it and retry.

Other tabs receive the pending flag through storage events. This is a notification, never proof of ownership. Readers already open may have stale state. Reload them after a restore. Drafts and the cloud outbox are independent. Synchronous settings, training log changes, old clients and competing edits to one local game still require care. Close other writers before restoring. Without Web Locks the app serializes operations within a tab and explicitly requests single-tab confirmation for restore and recovery. There is no lease timeout that can override a suspended tab.

Browser fixtures close a tab after data commit and before deleting the journal. The waiting exporter must reject the unfinished snapshot. Another navigation recovers it. Separate cases exercise injected quota errors and blocked rollback. These tests do not simulate an OS power failure.
