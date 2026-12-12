# Production browser checks
The browser acceptance workflow builds the app at the intended GitHub Pages base path. The test suite covers desktop Chromium and iPhone 13-sized WebKit (emulation, not physical iOS).
It checks route layout, analysis move branches, PGN and English checkers PDN import, duplicate prevention and filtered exports, backup merging into a fresh browser, persistent board preferences, repertoire drills, local chess persistence, and offline reload after service-worker activation.
Workflow artifacts: chess-trainer-static-site (compiled site), browser-test-results (report/traces/screenshots). To test the site locally, extract the compiled site to a folder named chess-opening-trainer, then from its parent run python -m http.server 8080 and open http://localhost:8080/chess-opening-trainer/. Do not open via file://. For an iPhone use HTTPS deployment; a LAN HTTP URL is not a secure context.
## Local acceptance

With Node 24 and the project dependencies installed, run the production suites from the repository root on Linux.

```sh
BASE_PATH=/chess-opening-trainer npm run build
npm install --prefix browser-tests --no-package-lock --ignore-scripts
npm --prefix browser-tests exec -- playwright install chromium webkit
npm --prefix browser-tests test -- core.spec.js checkers.spec.js
```

The tests use a local proxy on 4174 and preview on 4173. Run the isolated sync workflow separately with its synthetic build values. WebKit skips desktop drag, desktop drawing and direct offline emulation. Both browser projects test cached moves while the proxy disconnects the origin.

## Release checklist
- Check validation, browser acceptance, dependency audit, library benchmark and simulated sync on the candidate. Hosted smoke targets the deployed site.
- Test on real iPhone Safari and home-screen install; airplane mode chess/checkers, Stockfish, offline opening practice.
- Test actual Chess.com/Lichess API imports, public explorer authorization/rate limits, very large libraries, interrupted imports, backup encryption/restore, engine quality, and touch navigation.
- Review npm audit output and upstream dependency support before production release.
- Preserve the GitHub Actions Pages source and project base path. Verify the deployed build identity after an authorized release.
