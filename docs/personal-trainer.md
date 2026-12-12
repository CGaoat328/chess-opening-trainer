# Personal trainer extension
This fork retains upstream OpenChessTrainer under GPL-3.0. New modules add local chess and English draughts recording, IndexedDB storage, public Chess.com monthly archive imports, Lichess streamed exports, PGN imports, game replay and PGN/PDN export.
## Validation
Run npm ci, npm test, npm run check, npm run build. Test imports on a real account, persistence after refresh, touch interactions, promotion, checkers multiple captures and export/replay. Browser storage is not a backup: export records periodically. The current importer re-fetches archives and skips duplicate IDs; archive cursors are not implemented.
## Remaining
Integrate local Stockfish review, computer opponents, draw adjudication for checkers, robust PDN import, offline service worker and PWA installation, account-tagged analytics, repertoire, engine batch analysis, weakness detection, spaced repetition and optional sync. No credentials or native account switching.
