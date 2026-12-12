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
