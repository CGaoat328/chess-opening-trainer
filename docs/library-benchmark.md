# Large-library benchmark — phase 61

Run the opt-in test with Node 24 and an installed checkout:
- Linux/macOS: RUN_LIBRARY_BENCHMARK=1 npm run test:unit -- --run src/lib/personal-history/library-benchmark.test.ts
- PowerShell: $env:RUN_LIBRARY_BENCHMARK='1'; npm run test:unit -- --run src/lib/personal-history/library-benchmark.test.ts; Remove-Item Env:RUN_LIBRARY_BENCHMARK

The Large library benchmark GitHub Actions workflow runs automatically for the release PR and publishes benchmark-results/library.json and a job summary.

Measures 1,000 / 5,000 / 10,000 synthetic games: PGN splitting, normalized records and SHA-256 IDs, account statistics, cold opening parse/index, warm in-memory opening index, and saved report verification. The fixture has four legal short opening sequences, unique opponent names and unique game PGNs. The report verification fixture contains minimal synthetic report structures, not Stockfish analysis. Assertions check unique IDs, all matching games, successful parsing, equal cold and warm index results, and complete valid report selection. No fixed millisecond thresholds are enforced; runner times vary. Heap is a point-in-time process measurement, not peak or device memory.

This is a CPU/data-processing baseline, not real user history, an IndexedDB throughput benchmark, a full game engine benchmark, or an iPhone performance test. The warm pass uses already parsed data in memory and does not measure the persistent cache's disk lookups. Longer diverse games, browser database and storage costs, responsiveness, import API rate limits, and engine latency require separate measurement. No personal data is accessed or uploaded. Compare multiple runs on equivalent environments before making speed claims.

## First measured baseline
Run 48955515584 on a5961260389f9d1ad26988614e1065aa415b6b71, Linux GitHub-hosted runner, Node 24. Correctness assertions passed.

| Games | Split ms | Normalize ms | Stats ms | Cold opening ms | Warm in-memory ms | Verify reports ms | Heap MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1000 | 3.5 | 32.8 | 6.1 | 414.1 | 4.2 | 12.2 | 18 |
| 5000 | 14.1 | 96.1 | 18.6 | 1976.2 | 20.7 | 56.4 | 48 |
| 10000 | 19.4 | 185.9 | 46.6 | 3801.5 | 33.5 | 125.1 | 53 |

https://github.com/CGaoat328/chess-opening-trainer/actions/runs/48955515584

These synthetic PGNs have source pgn, so statistics measure ownership and result aggregation, not the online-platform rating-series path. All four openings repeat and produce only 23 distinct indexed positions; the warm/cold timing comparison isolates parsing and does not quantify end-to-end user speedup. No engine evaluations, browser storage operations, or network requests were benchmarked.

## Phase 88 — importer benchmark

Run `RUN_IMPORT_BENCHMARK=1 npm run test:unit -- --run --reporter=verbose --silent=false src/lib/personal-history/import-benchmark.test.ts` on Node 24. Each source supplies 3,000 synthetic records twice. The benchmark uses six monthly JSON responses, chunked UTF-8 NDJSON without a final newline and a CRLF PGN file. Three legal 24–40 ply lines include castling, captures, clock comments, mixed results, ratings and Unicode. A shared map models insert-only storage. Assertions cover 9,000 distinct IDs and zero additional records on repeat.

Local pre-recovery baseline, Node 24.22.3, Linux, 12 December 2026. Each cell reports initial / repeated import.

| Source | Time (ms) | Heap at start (MiB) | Highest batch sample (MiB) |
| --- | ---: | ---: | ---: |
| Chess.com | 266 / 406 | 40 / 41 | 41 / 55 |
| Lichess | 222 / 174 | 54 / 42 | 66 / 83 |
| PGN | 354 / 475 | 75 / 94 | 94 / 111 |

The heap includes retained records, fixtures and the test runner. Garbage collection can run between samples. These observations do not measure peak resident memory, real API latency or device limits. The Playwright import scenario exercises IndexedDB separately with intercepted network responses and overlapping file records. No personal account is involved.

Chromium and mobile WebKit each retained 1,500 unique games across reload. A combined PGN added 500 new games and skipped 1,000 already fetched through the simulated APIs. Repeating it skipped all 1,500. The fixture blocks service workers so browser request interception also works on WebKit. Offline behavior is tested in separate contexts.

## Phase 96 profiles

RUN_LIBRARY_BENCHMARK=1 now includes 25,000 records. On Node 24 in this workspace the 10k and 25k runs took 439 and 778 ms for import, 4.73 and 11.72 s for cold opening indexing, 49 and 208 ms for cached indexing and 239 and 815 ms for bulk report fingerprint verification. Sampled heap was 66 and 120 MiB. Four repeating openings underestimate position diversity. These times exclude Stockfish search and are observations, not thresholds.

After the Pages build, run `RUN_STORAGE_BENCHMARK=1 npm --prefix browser-tests test -- scale.spec.js`. The browser profile seeds synthetic 200-ply records into isolated IndexedDB in batches of 500. It measures a page reload with an empty in-memory index, 100 primary-key reads and replay. Chromium at 10k, 25k and 50k took 502, 1016 and 1138 ms to reload and 4–6 ms for the point reads. Browser disk caches were warm. No physical device memory measurement was performed.

My Games scans 256 records per request in a single read transaction, retaining metadata and search headers. Full records are fetched on selection. Filtered export assembles blob parts from 128 originals at a time. All metadata is still indexed in memory. Full backup, explorer and bulk analysis still read full records. Prioritize incremental indexing and bounded report processing for these paths.

Mobile WebKit emulation at 10k, 25k and 50k took 639, 817 and 1208 ms for reload and 3, 23 and 10 ms for 100 reads. A separate Chromium bulk-analysis profile using the local Stockfish worker at 100 ms per position took 8.27 s to analyze and save one 40-ply synthetic game including navigation, then 419 ms to reopen and reuse it. This also verifies that a saved checkers identity does not block an unrelated chess report. Run the opt-in scale suite above to reproduce.


## Stacked prototype scale acceptance

CPU profile now additionally measures metadata indexing, rapid/date filtering and high-cardinality opponent grouping across 1k, 5k, 10k and 25k synthetic records. Assertions preserve all groups, records and unknown outcomes. The opt-in browser scale profile extends the existing 10k/25k/50k IndexedDB fixture to Statistics page load, opponent breakdown, 50 visible group rows, exact search/drill-down and full CSV row count after search. Timings are observations, not speed thresholds or memory guarantees. CPU and browser profiles use synthetic data only; browser engines run independently and upload logs/traces. The separate Prototype scale acceptance workflow targets the browser-regressions draft, so neither existing full browser run is replaced. No production environment or real account data is used. New measurements pending CI; do not compare with earlier baselines until equivalent conditions are established.
