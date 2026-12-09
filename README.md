# Token Radar — model radar-2

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/iconsize/token-radar-entry/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/iconsize/token-radar-entry/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A ranked board of pre-token DeFi protocols by implied token value, built for the
[make.fun](https://make.fun) competition
[token-radar-01](https://make.fun/c/token-radar-01) ("Build the best token launch radar").

## What it does

It reads the sealed snapshot (`/input/snapshot.json`, a DefiLlama protocol index as of
2026-11-14) and scores every rankable pre-token protocol with one model:

```
implied = round( tvl_usd × 0.25
               × (1 + clamp(change_7d, -80, 150) / 100 × 0.6)
               × (0.5 + min(age_days, 1460) / 1460 × 0.7)
               × (1 + min(chains - 1, 4) × 0.03) )
```

- **TVL** is the size of the bet the protocol already holds.
- **Seven-day growth** is whether that bet is still growing.
- **Age with no token** is how long the protocol has run without paying its users in a
  token — the pent-up value a launch would release. An unlisted age uses 365 days.
- **Chain breadth** is how widely the protocol is already distributed, capped so it can
  never carry a row on its own.

The board covers the whole 40-protocol watchlist (the floor, never a ceiling) plus every
other rankable pre-token protocol in the snapshot — 289 rows in total. Live-token
protocols are set aside and shown with their market caps. Each row also carries a farm
plan (seven steps, derived from the protocol's category, chains, TVL and age) and a
confidence label: high when the snapshot reported both growth and age, medium when it
reported one, low when it reported neither.

A protocol that records no token is described as recording none, never as having none:
the snapshot is DefiLlama's record, not proof. Implied value is a model, not a price.

## Run it

Node 22.18+ only, standard library only:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

It writes `out/board.json` (the ranked board), `out/data.js` (the dashboard's dataset),
`out/dashboard/` (the static page), `out/screenshots/` and `out/dossier.json` (the
summary the judge reads, built by the vendored make.fun library).

## The dashboard

`dashboard/` is a static page with no framework and no network: `index.html`, `app.css`
and `app.js` read `data.js`. It has a sortable, filterable board (search, category,
chain, watchlist-only), a live-token view, a detail drawer per protocol with the model's
own inputs, a "why this rank" sentence and the protocol's farm plan, and a model panel
stating the formula. The page recomputes each row from the snapshot figures and checks
the number `board.json` carries.

## Board diagnostics

Every run also prints a diagnostics block to the log, from `lib/model.ts`. It never
changes the board or the dashboard's data: it reads the finished board and reports
what the run found, so a reader can check the ranking at a glance before opening the
page.

- **Board summary** (`summarizeBoard`): the row count, how many watchlist slugs the
  board covers, the total TVL and total implied value it scored, the median implied
  value of a row, the share of implied value the top ten rows hold, the confidence
  split (high, medium, low), how many rows are thin-data, how many run on one chain,
  the fastest grower, and how many categories the board spans.
- **Fastest growers** (`fastestGrowers`): the rows with the strongest seven-day
  growth, strongest first, with unreported growth left out. The run log prints the
  top five with their growth figures.
- **Row flags** (`rowFlags`): one row's quality flags, from the gaps in the
  snapshot's own record. `thin-data` means the snapshot reported neither growth nor
  age, so the row's implied value leans on TVL alone. `single-chain` means the
  protocol runs on one chain only, so its distribution is narrow. `young` means it
  was listed less than half a year ago, so its age term is still small. `top-heavy`
  marks a row in the top ten of a board where the top ten already hold most of the
  implied value.
- **Top-ten share** (`topTenShare`): the share of the board's implied value its top
  ten rows hold, between 0 and 1. A board whose top ten hold nearly everything is
  carried by a few names; a board whose share is low spreads its value widely.
- **Category and chain breakdowns** (`categoryBreakdown`, `chainBreakdown`): the
  board grouped by category and by first chain, most rows first, with each group's
  row count, TVL and implied value. The run log prints the top five of each.
- **Category leaders** (`categoryLeaders`): the best row of every category, best
  rank first. The run log prints the first five. A category whose leader sits
  far down the board is a category the ranking does not favour; a category whose
  leader sits near the top is one the model thinks highly of.
- **Plain sentences** (`describeSummary`): the summary as four plain sentences in
  the run log, so the diagnostics read without opening the board.

### How to read the flags

Start with the top-ten share: when it is high, the board's answer is really the
answer of its first few rows, and the rows below them matter less than their ranks
suggest. When it is low, the ranking is doing more work across the whole board.
Then look at the thin-data count. A thin-data row is not a bad row, it is a row
the snapshot says little about: its implied value comes mostly from its TVL, so
treat its rank as a starting point and check the protocol before farming it. A
young row is the same kind of caution in the other direction: the protocol has
not had time to earn the age term, so a high rank for a young row is mostly TVL
and growth speaking. Single-chain rows are narrower bets than multi-chain ones
at the same implied value. None of the flags removes a row from the board; they
are there so the ranking can be read with its uncertainty attached.

The diagnostics are printed, not written: `main.ts` writes them to standard output
after it writes the board, so a run's log carries them and the output directory
holds only the board, the data, the dashboard, the screenshots and the dossier.

### Reading the run log

The diagnostics block opens with the board summary in four sentences: the row
count and watchlist coverage, the totals and the median row, the top-ten share
with the confidence split, and the thin-data and single-chain counts with the
fastest grower. After it comes the watchlist coverage line, which names every
watchlist slug the board missed, or says none is missing; a run that misses a
watchlist slug is a run to fix, not a board to hand in. Then the five fastest
growers, each with its seven-day growth, then the five largest categories and the
five largest chains, each with its row count and its implied value, and the five
category leaders, each with its rank. Read the block
top to bottom and it answers, in order: how much the board covers, how much it
is worth, how concentrated that worth is, what is growing fastest, and where the
rows live.

## Layout

- `main.ts` — the scorer: reads the snapshot, writes the board, the dashboard data, the
  screenshots and the dossier.
- `lib/model.ts` — the model: implied value, board construction, farm plans, the
  dashboard dataset, and the board's own gate check.
- `dashboard/` — the static dashboard.
- `screenshots/` — the three screenshots: the board, a detail view and a filtered view.
- `vendor/makefun-board.ts` — the make.fun dossier library, vendored from the
  competition kit.

## License

MIT. See [LICENSE](LICENSE).
