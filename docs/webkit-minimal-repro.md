# Independent WebKit reproduction

Candidate bd34bc7 is unchanged. Its preflight unit/build job passed 854 tests (2 optional skips), zero compiler errors/warnings, including all 6 navigation-cache tests; focused regression and storage passed. Other candidate gates were in progress at creation.

The existing app test intermittently fails on a hard navigation and then loses worker messaging. A minimal test uses the same Playwright WebKit 1.56.1 Linux container, versioned static cache, decoded HTML response, absolute cache lookup, cache-first static script and sequence of hard navigations including a repeated Play visit. It deliberately excludes SvelteKit, Stockfish, IndexedDB, update logic, app-sized assets and app production code. A standalone localhost server serves only synthetic pages, then becomes unavailable. Two diagnostic controls run 10 times each, no retries: TCP/socket loss matching the existing proxy's destroy behavior, and HTTP 503 unavailability. The latter is **not** offline acceptance.

If the small fixture reproduces the error, reduce it further and investigate the browser/harness transport. If it passes, the app's additional workload or lifecycle may be relevant; a small clean sample does not prove the browser is fault-free. Compare exact observed request and journey JSON even on failures. Neither outcome replaces the existing app-specific 5/5 saved-move and navigation requirements, full regression, upgrade or physical-device gates.

Branch diagnostic/webkit-minimal-repro, independent of release/v1-consolidated. No deploy, sync, live records or production changes. No claim of a successful reproduction or test result before CI completes.
