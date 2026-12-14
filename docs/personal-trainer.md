# Personal game library

My Games stores games in IndexedDB. Public history updates use [device-local checkpoints](sync.md). Full rescan revisits the entire available history. Local Play supports two players, computer opponents and physical game recording. Stockfish review, checkers review, repertoire, bulk reports, practice, analytics and offline caching are implemented. See the [roadmap](roadmap.md) for remaining work.

## English checkers transfer

1. Export all or filtered PDNs from My Games, or open one checkers game and choose Export PDN.
2. On the receiving device, choose **Import PGN or PDN files** in My Games. Use the `.pdn` extension for checkers. The existing `.pgn` and `.txt` flow reads chess records.
3. Filter by source **pdn** to replay a game or open Checkers review. Add a name under **My accounts → Imported PDNs** for side and result filters. Black plays first and scores a win for `1-0`. Unfinished games use `*`.

The supported format is the app's English checkers export with `[GameType "21"]`, standard or [custom starts](checkers.md), numbered squares 1–32 and full jump paths. For example:

```text
[GameType "21"]
[Date "2026.12.12"]
[Black "River"]
[White "Hill"]
[Result "*"]

1. 9-13 21-17 2. 5-9 17-14 3. 9x18 *
```

Dates are optional for older exports. New local saves include a date. Each record needs a final result marker. A declared result may represent resignation or an agreed draw. A decisive board ending must agree with the marker. Unsupported headers, invalid variations, incomplete jumps and illegal moves reject the file. Limits are 4 MiB, 1,000 records per file and 2,048 turns per game. Earlier files in a multi-file import stay saved on error.

Each imported record uses a SHA-256 ID after line-ending and outer whitespace normalization. Reimporting the same record skips it. Editing headers or internal spacing can create a separate record. Local recordings keep their original editable IDs. Imported copies are for replay and review only.

Plain and encrypted backups include PDN records. Versions before phase 84 reject backups containing the new `pdn` source. Keep a pre-upgrade backup and use an updated app for restore. A PDN export alone does not include settings, analysis or training progress.
