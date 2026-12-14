# December 14, 2026 — development pause handoff

## Working release
- Existing iPhone origin: https://chess-beta-theta.vercel.app. Last confirmed READY commit at handoff: d1971e2. Preserve the origin and installed app. Do not clear site data.
- Release candidate: feature/quick-play-entry at 71fac76c59d87244a4c40b644aa40bead0ed5384. Multi-account incremental imports, bounded analysis, dashboard readiness, release notes and device diagnostics. Preflight, app validation, large-library benchmark, security audit, dependency experiment, sync pilot and prototype scale passed. Repeat browser acceptance was running when recorded; see GitHub Actions for current results.
- Visual candidate: feature/visual-game-setup, draft PR #26, at 28e3ab3954f9ad56fa6b533e4202dee3b74c13a1. Visual opponent/colour/style choices, percentage slider, adaptive local bot, playing-side avatars and clearer Home. Previous type check and unit tests passed after SVG fix; latest commit needs full validation. Bot settings recorded in PGN headers without new storage schema. Strength targets are heuristic, not calibrated Elo.
- Coaching assessment: draft PR #25, feature/coaching-evidence-profile. Validate separately.

## Release order
1. Check exact candidate SHA's preflight, browser and regression results; investigate failures before Vercel.
2. Keep stable beta origin; use separate origin for experiments. Do not automatically migrate local data. Preserve rollback.
3. On real iPhone test new game, bot reply, colour, save/resume, update, airplane-mode relaunch, backup export and locating the saved file.
4. Verify live public Chess.com/Lichess imports, deduplication and cancellation with actual identities.
5. Record exact deployed SHA and limitations.

## Deferred
Cloud sync stays disabled in phone builds. Private family profiles, voice expansion, TV controllers, calibrated humanlike bots, per-player adaptive coaching, advanced tournament features and online play are later tasks. Preserve toggles and main branch. Shared-device adaptive bot history is not player-specific. Git-triggered Vercel release is not configured. Physical iPhone and live provider tests are not verified.
