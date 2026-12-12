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

## Phase 90 — local acceptance

The manifest keeps the existing start URL, scope, identity and standalone display mode. The supplied SVG artwork also ships as 192 and 512 pixel PNGs and a 180 pixel Apple touch icon. On a subpath, Chromium resolves the existing relative manifest ID against the origin and the launch URL against the manifest directory. Changing the ID could create a second installed app, so this release preserves it. Review identity before hosting more PWAs on the same origin.

A clean Pages-path build passed the Pixel 5 Chromium and iPhone 13 WebKit emulation checks for launch URL, scope, icon decoding and service worker readiness. Chromium reported no installability errors. In a separate temporary Linux Chromium profile, the DevTools PWA API installed the app. After selecting standalone display mode it launched at the project path, matched standalone mode and reloaded after the preview server stopped.

Both production browser projects loaded a bundled book, started Stockfish and saved and restored a checkers turn with the origin disconnected. Core acceptance also covers chess move persistence during disconnection. Localhost is a secure browser context. Use the project preview server because a plain file server can return 404 for extensionless prerendered routes, preventing cache installation.

Physical iPhone Safari installation, launch from the Home Screen, airplane mode, operating-system storage pressure and upgrade from a deployed version still need device testing. The tests use local builds and synthetic games.
