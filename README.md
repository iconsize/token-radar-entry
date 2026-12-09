# Token Radar — model radar-2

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
