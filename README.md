# OpenChessTrainer

Free, open-source, local-first chess study and training application. This fork extends OpenChessTrainer with a personal game library, analysis tools, checkers, training analytics and portable backups.

**Expected GitHub Pages address:** https://cgaoat328.github.io/chess-opening-trainer/ (hosting setup and deployment must be verified; this is not a claim the current release is live).

Original upstream: https://openchesstrainer.com. See credits below.

Pick an opening and either **learn to play it** (you play it, the bot defends
with realistic replies) or **learn to refute it** (the bot plays it — traps
included — and you counter). Every move you make gets instant feedback.

## Features

- **Opening book bot** — bundled opening trees built from the
  [Lichess Opening Explorer](https://lichess.org/analysis#explorer), weighted
  by real games in club-level rating bands. The bot samples the book: a
  variability slider goes from "always the main line" to "explore sidelines".
- **Sub-line picker** — at any book fork the trainer lists the candidate moves
  (with play %, main/trap/theory badges and named refutation labels) and can
  draw them all as arrows. Pick a named variation up front, or click a branch
  mid-game, to **pin** the bot to one specific line and drill it deterministically.
- **Openings**: London System, Caro-Kann Defence, Wayward Queen Attack,
  Napoleon Attack, Greco Defence (early …Qf6), Fried Liver Attack, Italian
  Game, Ruy Lopez, Sicilian Defence, French Defence, Queen's Gambit, Vienna
  Game.
- **Per-move feedback** — book moves get instant badges with real play
  percentages; other moves are graded by Stockfish (Best / Good / Inaccuracy /
  Mistake / Blunder).
- **Hints** — green arrow for the top book move, blue arrow for the engine's
  suggestion once out of book.
- **Take back & navigation** — rewind your last move and retry it, or browse
  the game with arrow keys / the move list.
- **Adjustable strength** — Elo 400–2800 via Stockfish (`UCI_Elo`, with
  Skill Level mapping below the engine's 1320 floor).
- **Game review** — fetch your recent games from Chess.com or Lichess and
  analyze them locally: per-move quality badges, per-player accuracy
  (Lichess formulas), and a clickable eval graph. Analysis runs on your device; public game imports and opening statistics require online services.
- **Fully static** — Stockfish 18 (lite single-threaded NNUE WASM) runs in a
  Web Worker; opening data is plain JSON. Works offline once loaded, deploys
  on any static host (no COOP/COEP headers needed).

### Local-first features

- Full available public Chess.com and Lichess game history, [incremental updates and interrupted import recovery](docs/sync.md), PGN files, [English checkers PDN imports](docs/personal-trainer.md), saved public identities, deduplication, replay and PGN/PDN export.
- Local chess and checkers, including computer opponents, recording and saved games.
- Analysis board with move tree, Stockfish, FEN/PGN, named theory, repertoire preparation, personal opening explorer and saved workspaces with position drawings and separate recovery drafts.
- Bulk engine reports, mistake-derived exercises with optional continuations and alternative checks, spaced repetition, opening recall tracking, personalized curriculum, rating and opening statistics, training goals and study sessions.
- Board appearance and input settings, regular and passphrase-encrypted backups.
- Offline app caching after an initial online load. Physical iPhone Home Screen and airplane-mode testing remain outstanding.

The ordinary production build keeps experimental cloud authentication and repertoire sync disabled. The isolated development pilot is not a live account service or full automatic synchronization. See [release checklist](docs/release-stabilization.md), [workspace documentation](docs/analysis-workspaces.md) and [sync design](docs/automatic-sync-design.md). Browser storage is device-local and can be cleared; keep private backups. No personal records belong in this repository.

## Quick local and TV startup

Use Node 24 and install the locked dependencies once with `npm ci` (Windows PowerShell: `npm.cmd ci`). From the checkout, run `npm run room:start` to build and start the local-only companion, or explicitly use `npm run room:start -- --trusted-lan` on trusted home Wi-Fi. On Windows use `npm.cmd` in place of `npm`. Open the printed address on your computer and phone. Stop an existing companion before rebuilding. The launcher does not deploy, enable cloud sync or open firewall ports. See [shared rooms](docs/shared-tv-rooms.md#phase-113--one-command-local-startup) for persistence and safety details.

## Development

See the [development roadmap](docs/roadmap.md) for the current baseline, review scope and open release gates.

```sh
npm ci             # also copies the engine into static/stockfish/
npm run dev        # dev server
npm test           # unit tests
npm run check      # Svelte and TypeScript validation
npm run build      # static production build in build/
npm run preview    # preview the build; set BASE_PATH at build time for a subpath
```

Stack: SvelteKit 3 + Svelte 5 (runes) with `adapter-static`, TypeScript,
[chessground](https://github.com/lichess-org/chessground),
[chess.js](https://github.com/jhlywa/chess.js),
[stockfish](https://github.com/nmrugg/stockfish.js), Vitest.

## Rebuilding the opening books

The trees in `static/openings/` are generated and committed. To rebuild or add
openings, edit `scripts/openings.config.ts` (seed lines define the system;
rating bands, depth and pruning are per opening), then:

```sh
LICHESS_TOKEN=lip_xxx npm run build:openings          # all openings
LICHESS_TOKEN=lip_xxx npm run build:openings london   # one opening
npm run build:openings -- --seed-only                 # offline: seed lines only
```

The Lichess explorer requires authentication — create a personal token (no
scopes needed) at https://lichess.org/account/oauth/token. The script queries
serially at ~1 req/s with backoff and caches responses in `scripts/.cache/`
(gitignored), so re-runs only pay for new positions.

**Named variations** for the sub-line picker are authored per opening as
`namedLines` in `scripts/openings.config.ts` (a labelled SAN line, optionally
`trap`). A full `build:openings` emits them into the tree's `variations`. To add
or refresh them on already-built books *without* an explorer token, run:

```sh
npm run build:variations                 # all openings with namedLines
npm run build:variations wayward-queen   # one opening
```

## Deployment

Configure repository Settings → Pages → Build and deployment → Source → GitHub Actions first. Pushes to `main` then trigger `.github/workflows/deploy.yml` (builds with `BASE_PATH=/chess-opening-trainer`). The workflow checks tests, types and runtime dependency audit; it does not create the Pages site or deploy feature branches. Deployment success and real-device verification are separate release gates.

## License & credits

GPL-3.0 (see `LICENSE`) — required by chessground and Stockfish.

- [Chessground](https://github.com/lichess-org/chessground) board (GPL-3.0)
  and the cburnett piece set by Colin M.L. Burnett (CC BY-SA 3.0).
- [Stockfish](https://stockfishchess.org/) engine with NNUE, WASM port by
  [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0).
- [chess.js](https://github.com/jhlywa/chess.js) rules engine (BSD-2-Clause).
- Opening statistics from the
  [Lichess Opening Explorer](https://lichess.org/analysis#explorer)
  (data CC0).

## Distance practice and shared rooms

Analysis, opening drills, endgames, lessons, personal puzzles and supported play/review screens offer a distance control panel. Type or dictate a legal move, choose it with keyboard arrows or a standard-mapped controller, or opt in to a bounded browser voice session with separate spoken confirmation. Speech recognition and controller support depend on the browser and device. These features do not run a background wake-word service.

Rooms support same-browser tabs and an optional companion for phones and a shared display. On a trusted local network, build for the root path (`npm run build`, with no BASE_PATH override), then run `npm run room:lan -- --host 0.0.0.0 --port 4180`. Open the companion address on the display, create a LAN room, and use role-specific links or QR codes on the phones. Do not port-forward the HTTP companion or use it on an untrusted network. The optional HTTPS pilot requires an independently configured trusted certificate and host creation key; it is not deployed by GitHub Pages. See [shared rooms](docs/shared-tv-rooms.md) and [release gates](docs/release-stabilization.md).
