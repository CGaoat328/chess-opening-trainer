# English / American checkers

The rules reference is [WCDF Rules of Draughts](https://www.wcdf.net/rules/rules_of_checkers_english.pdf). The federation host was unavailable during development. The [archived rules text](https://github.com/Lehi-Innovation/boardgame-rules/blob/54ffd9a9c800e60ee0c2bca6939b37d16b9e752d/extracted/checkers-rules.txt) supplied the text of rules 1.32 and 4.7.

- Under 1.32.1 a player can claim before playing a legal move that would create the third occurrence. The claim button names the intended move. Both piece ranks and side to move matter. The intended move stays unplayed.
- Under 1.32.2 both players must have made 40 moves each without any capture or uncrowned advance. The counter resets on either event. Claims are voluntary. Won positions remain wins.
- For two players or physical recording, the previous mover can offer after moving. The opponent may accept, decline or play on. Pending offers survive reload. The app records the result and reason. Undo turn removes the last played turn and clears draw state. The computer neither negotiates nor claims. Tournament etiquette on repeated offers, referees and clocks is outside the local game.
- Archived histories replay as recorded. Claims do not retroactively stop older games. Replaying a custom start uses its own board and side, without inferring earlier repetitions.

## PDN subset

See [PDN 3.0](https://pdn.fmjd.org/), the [CheckerBoard FEN notes](https://github.com/eygilbert/CheckerBoard/blob/c6dbd08970608806dc212fe79d1dc3c3b67d3128/fen.c) and [documented parser examples](https://github.com/bcorfman/raven-checkers/blob/eb336483277823c31ab1ab6b688c7ab90c89183d/parsing/PDN.py). Interoperability was checked with synthetic fixtures. The FMJD host was unavailable for a full conformance review.

GameType 21 supports brace and semicolon comments, attached move numbers, unambiguous abbreviated jumps and parenthesized alternatives to the immediately preceding turn. Each branch is checked for legality. Limit 8 nested levels, 64 branches and 2,048 turns in total. Choose a line in My Games. The original PDN retains comments and branches for export. Engine review evaluates the main line only.

```text
[GameType "21"]
[SetUp "1"]
[FEN "B:BK1:WK32"]

1. 1-5 (1. 1-6) 32-28 *
```

Custom starts accept B or W to move, two color sections in either order, K for kings and ascending numeric ranges. Each side needs 1–12 pieces. A start must permit a legal turn. Unknown tags, other game types, ambiguous captures and incomplete branches are rejected. Use an updated reader for custom-start backups. There is no interactive setup editor or variation engine review.

## Phase 96 interchange

Accept the extended English GameType 21,B,8,8,N1,0 and its alternative first-move numbering as emitted by the [pydraughts writer](https://github.com/AttackingOrDefending/pydraughts/blob/master/draughts/PDN.py). Recognize 2-0, 0-2 and 1-1 using first-player scoring. Keep the exact imported text for export and hashing. Synthetic examples cover this layout. Other board orientations, other numbering systems and ambiguous 0-0 remain unsupported. The official PDN site was inaccessible.
