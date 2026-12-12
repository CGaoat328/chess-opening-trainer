# Production browser checks
The browser acceptance workflow builds the app at the intended GitHub Pages base path. The test suite covers desktop Chromium and iPhone 13-sized WebKit (emulation, not physical iOS).
It checks route layout, analysis move branches, PGN import and duplicate prevention, backup merging into a fresh browser, persistent board preferences, repertoire drills, local chess persistence, and offline reload after service-worker activation.
Workflow artifacts: chess-trainer-static-site (compiled site), browser-test-results (report/traces/screenshots). To test the site locally, extract the compiled site to a folder named chess-opening-trainer, then from its parent run python -m http.server 8080 and open http://localhost:8080/chess-opening-trainer/. Do not open via file://. For an iPhone use HTTPS deployment; a LAN HTTP URL is not a secure context.
## Release checklist
- Verify both CI workflows pass; inspect actual failures instead of treating a successful build as a functional test.
- Test on real iPhone Safari and home-screen install; airplane mode chess/checkers, Stockfish, offline opening practice.
- Test actual Chess.com/Lichess API imports, public explorer authorization/rate limits, very large libraries, interrupted imports, backup encryption/restore, engine quality, and touch navigation.
- Review npm audit output and upstream dependency support before production release.
- Enable GitHub Pages source GitHub Actions in repository settings; CI lacks permission to create the Pages site.
