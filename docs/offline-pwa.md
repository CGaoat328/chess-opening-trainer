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

## Phase 95 physical acceptance script

Use an isolated HTTPS preview origin and synthetic data only. Record commit, iPhone model, iOS version, Safari settings, free space, installation mode, network state and observed result for every step. Record Safari and Home Screen separately because their storage can differ. An authenticated preview may require a fresh login when installed.

1. Open the preview in Safari while online. Confirm the build revision and wait for Offline files ready. Add to Home Screen from Share, launch the icon and verify standalone layout, safe areas and rotation. Wait for readiness again.
2. Import two synthetic games, save a repertoire line, analyze a game, grade a puzzle and save a workspace with two branches. Export an encrypted backup to Files. Record IDs and counts using a separate plain synthetic export.
3. Enter airplane mode, disable Wi-Fi and cold-launch. Navigate directly between Analysis and Play, enable Stockfish, load a book and record a checkers move. Test tap, drag, flip, annotations and promotion. Force-close and reopen. Verify saved moves and progress.
4. On a disposable second profile restore the file. Interrupt a large restore by closing the app. Relaunch, wait for recovery, compare exports against the pre-restore state or complete committed result, retry twice and verify IDs, PGNs, reports, training and repertoire. Test low available space only on a lab device. Never clear original data.
5. Reconnect and load a newer build at the same isolated origin. Close old windows, reopen and repeat offline launch and export comparisons. Record stale worker behavior, auth redirects, failures and timing. Stop on any data mismatch.

WebKit previously reported an internal navigation error after offline engine startup. The proxy test retains the failing navigation and attaches controller and cached Play paths before it. Run the disconnected scenario repeatedly with --repeat-each=5 and inspect traces. A successful rerun does not establish the cause.

A separate mobile WebKit run reached Play, then lost the IndexedDB connection during local play. Play retries an IndexedDB UnknownError once after 250 ms for a local game put with the same ID or a saved-list read. A persistent write failure offers Retry save. Keep the tab open and retry before switching games. A failed list refresh after a committed save reports that the game was saved. Synthetic connection failures cover both retry outcomes. This does not establish why WebKit disconnected or guarantee recovery after OS termination.

## Phase 104 mobile follow-up

On a physical iPhone, check the full-width navigation menus in portrait and landscape, safe areas, long labels, scrolling the menu with VoiceOver, and return to the selected route. Verify paused puzzle recovery by solving one decision, requesting a hint, reloading and resuming; confirm committed review appears only once. The tab-local checkpoint is not a guarantee after force-close. Record Safari and installed Home Screen results separately. No physical device result is available from GitHub CI. Existing disconnected-origin assertions remain enabled.

## Distance and shared-display physical acceptance

On a private trusted LAN and disposable room, scan a guest or presenter QR from a TV or monitor using a real phone. Test board/notation/analysis/compare layout changes, role separation, proposals with stale parent positions, reconnect after disabling Wi-Fi, completed game export, bot reset and host close. Verify no personal data or host credential appears in spectator views. Then use a paired keyboard remote or standard-mapped gamepad with directional square selection, a remapped confirm button, held-button protection and focus-loss stop. With voice permission granted, try a prefixed move followed by separate confirmation, cancel, stale-position rejection, spoken feedback and stop while audio/PiP is playing. Test in a stationary safe setup before using a treadmill; do not rely on voice or a screen for safety-critical attention. Record failures, browser permission dialogs and hardware models. HTTP LAN may not expose microphone APIs; use a trusted HTTPS origin for voice tests. No physical-device results are claimed from synthetic CI.
