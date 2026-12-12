# Offline installation
The production SvelteKit build registers a service worker and precaches bundled assets, prerendered pages, static opening data, and the local Stockfish engine. External APIs are not intercepted. An initial successful online download is required. Service-worker cache and IndexedDB are separate; device storage eviction can remove either. Export games periodically.

## Acceptance tests
- Load the production site over HTTPS and wait for the offline readiness indicator.
- iPhone Safari: Share > Add to Home Screen; launch the installed app, enable airplane mode, reload and record/resume chess and checkers games.
- Verify opening practice and local Stockfish review work in airplane mode.
- Verify imports fail clearly when disconnected and work after reconnecting.
- Verify a deployed update is installed without losing IndexedDB games; close all app tabs if an updated worker is waiting.
- Confirm layout and home-screen icon on actual iOS hardware.

No claim of offline compatibility until these browser tests pass.
