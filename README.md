# Token Radar — token-radar-01 entry

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/DevKittool-arch/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/DevKittool-arch/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar for the make.fun `token-radar-01` competition. `main.ts` reads the sealed
protocol snapshot, scores every pre-token candidate, writes the ranked board and a static
dashboard, and packages a dossier — Node 22.18+, standard library only, no build step.

## Run

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
# or, inside the grader's container:
node main.ts            # reads /input/snapshot.json, writes /output
```

Outputs in the output directory:

- `board.json` — `{rows: [...]}` ranked by `implied_value_usd`, ranks 1..n, every watchlist slug
  covered, each row with ten snapshot fields plus `model` (the scoring decomposition) and eight
  `farm_steps`.
- `data.js` — `window.RADAR = {...}`: the dashboard's whole dataset, generated from the same board.
- `dashboard/` — static page (index.html, app.css, app.js), no framework, no network.
- `screenshots/` — three to four PNG/JPEG captures supplied with the submission.
- `dossier.json` — written last by `buildDossier` from `vendor/makefun-board.ts`.

## Model (`lib/model.ts`)

Candidate board = every watchlist slug present in the snapshot, plus early pre-token protocols:
below `floor_usd`, no token recorded (mcap, gecko_id and symbol all null), not a Bridge /
Canonical Bridge / Liquid Staking / Liquid Restaking / Restaked BTC / CEX category, name without a
version marker, no whole word wrapped/staked/staking, and not exchange-prefixed.

```
implied = round( tvl_usd
               × fdv_multiple(category) × launch_probability(category)
               × growth_factor × age_factor × chain_factor )
```

- `growth_factor = 1 + clamp(change_7d, -50, 200)/100 × 0.35` (null change → 1)
- `age_factor`: <180d → 1.12, <730d → 1.0, else 0.88, unknown → 1.0
- `chain_factor = 1 + min(chains, 6) × 0.01`
- Category priors live in `PRIORS`: trading venues, lending and CDPs carry the highest launch odds
  and FDV multiples; curators, allocators, RWA and wrappers score lower but nonzero.

Same input → same bytes. The dashboard recomputes nothing it cannot see: every figure in the detail
dialog is a field the model wrote.

---

<sub>Entered on [make.fun](https://make.fun/?ref=r18sgh8v&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
