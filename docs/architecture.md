# Architecture decisions

## Static delivery and offline startup

SvelteKit 3 prerenders the route shells with SSR disabled. The static adapter and the Pages workflow serve the site under a configurable base. Vite supplies that same base to navigation, worker and opening-book URLs. The worker derives its asset URLs from its registration scope. It caches bundled files, Stockfish and prerendered routes during installation. A failed download aborts the new cache. Activation removes older caches with the app prefix. External APIs remain network-only. See [offline acceptance](offline-pwa.md).

## Game state and storage

Chess.js owns chess legality. Chessground renders board state. The single-threaded Stockfish worker runs locally. English checkers uses the separate move generator and bounded computer search in `src/lib/local-play`. Black moves first in checkers.

IndexedDB stores full games, analysis, training records and saved workspaces. Local storage contains small settings, account selections and device-specific progress. A canonical platform URL identifies an online game. Untagged imports use content hashes and editable recordings use local IDs. The game store inserts missing imports without replacing existing games. Only explicit local saves update editable recordings. [Recovery drafts](analysis-workspaces.md) and named workspaces have separate lifecycles.

## Transfer and trust boundaries

Offline use does not require a cloud account. Backup decoding validates records before merge. Plain and passphrase-encrypted transfer share the same payload. Device import checkpoints do not travel with it. A [development-only Supabase pilot](automatic-sync-design.md) stages repertoire changes using per-owner revisions and conflict handling. Public history downloads are independent of this pilot. The simulated browser tests cover client behavior. SQL authorization and deployment require separate verification.

## Compatibility

Keep the static adapter and base path consistent across build and preview. The Kit 3 migration retains a deprecated alias for existing library imports. Replace it in a dedicated refactor. Preserve versioned backup readers and document when older clients cannot read new record sources. See [release history](release-stabilization.md).

## Decisions for phases 91–94

- **Restore boundary.** Keep the existing stores and portable v1 contract. Stage inserts and local settings in a durable [undo journal](restore.md). Delete the journal to commit. A pending flag gates startup and same-tab route changes. Use Web Locks where supported. Rollback compares stored values before undoing writes. Independent tabs can still race, including an identical insert. Keep other tabs closed during restore.
- **Rules and records.** Derive draw claims from legal checkers history so undo and reload recompute the same rights. Store offers and adjudicated results separately. Validate every PDN branch from its parent, keep original text and reuse the main path for engine review. See [rules and format boundaries](checkers.md).
- **Cloud boundary.** Keep the [pilot](automatic-sync-design.md) opt-in, per origin and owner. A pending operation survives interruption. Reconnect permission expires with the panel. Rebase conflicts explicitly and preserve delete revisions. No production migration or change to deployment settings.
- **Interaction model.** Use one Chessground adapter for chess, keeping user marks separate from hints. Tree node IDs own comments and drawings because equal positions can have different plans. Only a position and orientation cross the [practice-to-analysis handoff](analysis-workspaces.md). The original tab retains its mutable session.

## Decisions for phases 95–98

- Coordinate persistent mutations and backup snapshots under the existing Web Lock. Keep storage events advisory and fail closed on pending recovery. Unlocked clients require single-tab operation. See [coordination limits](restore.md).
- Separate browsing metadata from originals. Stream bounded batches from the existing game store and fetch full records on demand in My Games. Retain source-specific identity and checkpoint keys. See [measurements](library-benchmark.md).
- Keep the quota and receipt maintenance experiment outside automatic migrations. Rehearse against a disposable copy. Hosted use requires approval and operational cost review. See [recovery plan](automatic-sync-design.md).
- Extend the analysis tree with optional header, variation introduction and glyph data. Rebuild parent-first IDs after structural edits and remap position notes and marks. Use the legally replayed path for both repetition and engine evaluation. Keep line export separate from [annotated study transfer](analysis-workspaces.md).

## Proposed shared-screen architecture

[Shared TV rooms](shared-tv-rooms.md) define a separate ephemeral room boundary, not personal-history synchronization. Keep one authoritative game state and interchangeable input/display clients. Prototype the protocol locally before adding an approved hosted or LAN transport. The static offline application remains independently usable; no external room service has been enabled.
