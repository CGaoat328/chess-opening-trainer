# Large-library benchmark — phase 61

Run the opt-in test with Node 24 and an installed checkout:
- Linux/macOS: RUN_LIBRARY_BENCHMARK=1 npm run test:unit -- --run src/lib/personal-history/library-benchmark.test.ts
- PowerShell: $env:RUN_LIBRARY_BENCHMARK='1'; npm run test:unit -- --run src/lib/personal-history/library-benchmark.test.ts; Remove-Item Env:RUN_LIBRARY_BENCHMARK

The Large library benchmark GitHub Actions workflow runs automatically for the release PR and publishes benchmark-results/library.json and a job summary.

Measures 1,000 / 5,000 / 10,000 synthetic games: PGN splitting, normalized records and SHA-256 IDs, account statistics, cold opening parse/index, warm in-memory opening index, and saved report verification. The fixture has four legal short opening sequences, unique opponent names and unique game PGNs. The report verification fixture contains minimal synthetic report structures, not Stockfish analysis. Assertions check unique IDs, all matching games, successful parsing, equal cold and warm index results, and complete valid report selection. No fixed millisecond thresholds are enforced; runner times vary. Heap is a point-in-time process measurement, not peak or device memory.

This is a CPU/data-processing baseline, not real user history, an IndexedDB throughput benchmark, a full game engine benchmark, or an iPhone performance test. The warm pass uses already parsed data in memory and does not measure the persistent cache's disk lookups. Longer diverse games, browser database and storage costs, responsiveness, import API rate limits, and engine latency require separate measurement. No personal data is accessed or uploaded. Compare multiple runs on equivalent environments before making speed claims.
