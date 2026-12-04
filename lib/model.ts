// Token Radar's model: one sealed snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug on the snapshot's watchlist plus the early pre-token protocols below
// the watchlist floor that the filter still admits. A protocol is pre-token when its index entry
// records no token (no market cap, no CoinGecko id, no symbol); the snapshot's live-token protocols
// are kept apart and shown to the reader with their own market numbers.
//
// Implied value is the value a launch could plausibly carry if the protocol's record stayed as it
// is. It follows only from the snapshot's own figures and one category prior table:
//
//   base       = tvl_usd x fdv_multiple(category) x launch_probability(category)
//   growth     = 1 + clamp(change_7d, -50, 200) / 100 x 0.35   (null change_7d: 1)
//   age        = 1.12 under 180 days, 1.0 under 730, 0.88 after, 1.0 when unknown
//   chains     = 1 + min(chains.length, 6) x 0.01
//   implied    = max(1, round(base x growth x age x chains))
//
// Nothing in the table names a protocol: the same prior scores every row of a category.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** One category's prior: the FDV multiple a launch might reach on this TVL, and the odds it launches at all. */
export interface CategoryPrior {
  fdv_multiple: number;
  launch_probability: number;
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_floor: number;
  growth_cap: number;
  growth_weight: number;
  age_young_days: number;
  age_young_factor: number;
  age_mid_days: number;
  age_old_factor: number;
  age_unknown_factor: number;
  chain_step: number;
  chain_cap: number;
}

export const MODEL: ModelConstants = {
  growth_floor: -50,
  growth_cap: 200,
  growth_weight: 0.35,
  age_young_days: 180,
  age_young_factor: 1.12,
  age_mid_days: 730,
  age_old_factor: 0.88,
  age_unknown_factor: 1.0,
  chain_step: 0.01,
  chain_cap: 6,
};

/** The model's version label: the dashboard names it and the dossier quotes it. */
export const MODEL_VERSION = 'radar-2';

/**
 * The category prior table. Trading venues, lending and CDPs launch most often and at the largest
 * FDV relative to TVL; curators, allocators and RWA wrappers still can, but less; wrappers, staking
 * and restaking products are the least likely to issue their own token. `default` covers every
 * category the table does not name, and a null category.
 */
export const PRIORS: Record<string, CategoryPrior> = {
  Dexs: { fdv_multiple: 5.0, launch_probability: 0.55 },
  Derivatives: { fdv_multiple: 6.0, launch_probability: 0.5 },
  'Interest Rate Derivatives': { fdv_multiple: 4.5, launch_probability: 0.45 },
  Lending: { fdv_multiple: 5.5, launch_probability: 0.55 },
  'Uncollateralized Lending': { fdv_multiple: 4.5, launch_probability: 0.35 },
  CDP: { fdv_multiple: 4.5, launch_probability: 0.5 },
  'CDP Manager': { fdv_multiple: 3.5, launch_probability: 0.4 },
  Yield: { fdv_multiple: 4.0, launch_probability: 0.5 },
  'Yield Aggregator': { fdv_multiple: 3.5, launch_probability: 0.45 },
  'Basis Trading': { fdv_multiple: 4.5, launch_probability: 0.45 },
  'Leveraged Farming': { fdv_multiple: 4.0, launch_probability: 0.45 },
  'Liquidity Manager': { fdv_multiple: 3.5, launch_probability: 0.45 },
  Chain: { fdv_multiple: 6.0, launch_probability: 0.4 },
  'Prediction Market': { fdv_multiple: 8.0, launch_probability: 0.35 },
  Indexes: { fdv_multiple: 4.0, launch_probability: 0.4 },
  'Risk Curators': { fdv_multiple: 3.0, launch_probability: 0.35 },
  'Onchain Capital Allocator': { fdv_multiple: 3.0, launch_probability: 0.3 },
  RWA: { fdv_multiple: 3.5, launch_probability: 0.35 },
  CeDeFi: { fdv_multiple: 3.5, launch_probability: 0.4 },
  'Stablecoin Wrapper': { fdv_multiple: 1.5, launch_probability: 0.1 },
  Insurance: { fdv_multiple: 2.5, launch_probability: 0.3 },
  Payments: { fdv_multiple: 3.0, launch_probability: 0.3 },
  'Governance Incentives': { fdv_multiple: 3.5, launch_probability: 0.45 },
  'Staking Pool': { fdv_multiple: 2.5, launch_probability: 0.35 },
  Restaking: { fdv_multiple: 2.0, launch_probability: 0.15 },
  'Collateral Markets': { fdv_multiple: 2.5, launch_probability: 0.25 },
  'Crypto Card Issuer': { fdv_multiple: 3.5, launch_probability: 0.4 },
  'Dual-Token Stablecoin': { fdv_multiple: 3.0, launch_probability: 0.3 },
  'Anchor BTC': { fdv_multiple: 4.0, launch_probability: 0.35 },
  'Decentralized BTC': { fdv_multiple: 3.5, launch_probability: 0.3 },
  Farm: { fdv_multiple: 2.5, launch_probability: 0.25 },
  default: { fdv_multiple: 2.5, launch_probability: 0.25 },
};

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** The model's decomposition of one row, kept on board.json's `model` and in data.js for the detail view. */
export interface ModelParts {
  category: string;
  fdv_multiple: number;
  launch_probability: number;
  base_value_usd: number;
  growth_pct: number;
  growth_factor: number;
  age_days: number | null;
  age_factor: number;
  chain_factor: number;
  confidence: number;
  implied_value_usd: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: ModelParts;
  farm_steps: string[];
}

/** The dashboard's view of one row: the board fields plus the model's parts for the detail dialog. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  fdv_multiple: number;
  launch_probability: number;
  base_value_usd: number;
  growth_factor: number;
  age_factor: number;
  chain_factor: number;
  confidence: number;
  farm_steps: string[];
  on_watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Whole days from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The category's prior, or the default row when the snapshot names no category this table knows. */
export function priorFor(category: string | null): CategoryPrior {
  return (category !== null && PRIORS[category]) || PRIORS.default!;
}

/**
 * The full scoring of one protocol: every factor the implied value multiplies, kept for the
 * dashboard's decomposition. Deterministic: the same protocol and the same as_of give the same parts.
 */
export function scoreProtocol(p: SnapshotProtocol, asOf: string, model: ModelConstants = MODEL): ModelParts & { age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const prior = priorFor(p.category);
  const base = p.tvl_usd * prior.fdv_multiple * prior.launch_probability;
  const growthPct = p.change_7d === null ? 0 : clamp(p.change_7d, model.growth_floor, model.growth_cap);
  const growthFactor = p.change_7d === null ? 1 : 1 + (growthPct / 100) * model.growth_weight;
  const ageFactor =
    age === null ? model.age_unknown_factor : age < model.age_young_days ? model.age_young_factor : age < model.age_mid_days ? 1 : model.age_old_factor;
  const chainFactor = 1 + Math.min(p.chains.length, model.chain_cap) * model.chain_step;
  const implied = Math.max(1, Math.round(base * growthFactor * ageFactor * chainFactor));
  // Confidence is a data-quality read, not a forecast: a category prior plus whether the snapshot
  // carries the figures the factors lean on (age, 7d change, chains).
  const categoryKey = p.category ?? 'default';
  const coverage = (p.listed_at !== null ? 0.4 : 0) + (p.change_7d !== null ? 0.3 : 0) + (p.chains.length > 0 ? 0.3 : 0);
  const confidence = clamp(Math.round((0.45 + (categoryKey !== 'default' ? 0.15 : 0) + coverage * 0.4) * 100) / 100, 0, 1);
  return {
    category: p.category ?? 'Other',
    fdv_multiple: prior.fdv_multiple,
    launch_probability: prior.launch_probability,
    base_value_usd: Math.round(base),
    growth_pct: round4(growthPct),
    growth_factor: round4(growthFactor),
    age_days: age,
    age_factor: round4(ageFactor),
    chain_factor: round4(chainFactor),
    confidence,
    implied_value_usd: implied,
    age,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word wrapped/staked/staking marks a derivative product, not a launch candidate. */
const WRAPPED = /\b(wrapped|staked|staking)\b/i;

/** Exchange-prefixed names are custodial products, never launch candidates. */
const EXCHANGE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)/;

/** Categories whose members are infrastructure or custodial wrappers of tokens that already trade. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a below-floor protocol is an early radar candidate: pre-token, outside the excluded
 * wrapper categories, not a versioned pool, not a wrapped/staked product by name, and not an
 * exchange's own product.
 */
export function isEarlyCandidate(p: SnapshotProtocol, floorUsd: number): boolean {
  return (
    isPreToken(p) &&
    p.tvl_usd < floorUsd &&
    !EXCLUDED_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED.test(p.name) &&
    !EXCHANGE.test(p.name)
  );
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The board's coverage figures, for the headline and the dashboard. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/**
 * The protocols the board ranks, strongest implied value first, ranks 1..n. Every watchlist slug
 * present in the snapshot is in; every early candidate the filter admits is in.
 */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const watch = new Set(snapshot.watchlist);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && !watch.has(p.slug) && isEarlyCandidate(p, snapshot.floor_usd)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const parts = scoreProtocol(p, snapshot.as_of, model);
    return { p, parts };
  });
  scored.sort((a, b) => b.parts.implied_value_usd - a.parts.implied_value_usd || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.parts.age,
    implied_value_usd: s.parts.implied_value_usd,
    model: {
      category: s.parts.category,
      fdv_multiple: s.parts.fdv_multiple,
      launch_probability: s.parts.launch_probability,
      base_value_usd: s.parts.base_value_usd,
      growth_pct: s.parts.growth_pct,
      growth_factor: s.parts.growth_factor,
      age_days: s.parts.age,
      age_factor: s.parts.age_factor,
      chain_factor: s.parts.chain_factor,
      confidence: s.parts.confidence,
      implied_value_usd: s.parts.implied_value_usd,
    },
    farm_steps: farmSteps(s.p, s.parts.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Keep the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/**
 * The category's one qualifying action, in the words a farmer can follow. The choice is by category
 * keyword only; no protocol name is special-cased.
 */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity')) return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave it in place.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC through ${name} to ${chain} and use it inside the app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('option') || c.includes('basis')) return `Deposit $${capital} of USDC as margin on ${name} and open one small position.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and place one market position.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('index')) return `Deposit $${capital} into a ${name} vault or strategy on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('payment') || c.includes('card')) return `Route $${capital} of spend or payments through ${name} on ${chain}.`;
  if (c.includes('chain')) return `Run a small node or validator stake of about $${capital} through ${name} on ${chain}.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: eight deterministic steps, each an action with a cost and a time. The plan
 * is derived from the protocol's own record (category, chains, TVL, age), never a hand-written list.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const gas = capital >= 150 ? 8 : 4;
  return [
    {
      text: `Create a fresh wallet used only for this farm, fund it with exactly the capital you plan to risk, and store its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: `Open ${p.name}'s official site, find its points, rewards or airdrop page, and confirm the rules and the eligibility window before depositing anything.`,
      cost: 'nothing; read-only check',
      time: '10 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital plus about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Repeat one qualifying action each week, such as a deposit, a swap, a borrow or a governance vote, so the account shows recurring activity.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Keep the position open for at least ${hold} days so the activity lands in more than one snapshot window.`,
      cost: `the $${capital} stays committed in the position`,
      time: `${hold} days`,
    },
    {
      text: `Track points or rewards on the protocol's own dashboard, and never pay a third party to claim or boost a reward.`,
      cost: 'no fee to check; claims come only from the official page',
      time: '5 minutes a week',
    },
    {
      text: 'Log every transaction hash, date, amount and wallet address in a plain file so the position can be repeated or unwound cleanly.',
      cost: 'nothing but the log',
      time: '5 minutes per action',
    },
    {
      text: 'Set the exit rule now: withdraw the position if the protocol announces a token, halts deposits, or the position loses more than 15% of its value.',
      cost: 'about $2 of gas to unwind when triggered',
      time: 'decide once, check weekly',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, 40)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, carrying the model's parts for the detail view. */
export function radarRow(row: BoardRow, watch: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    fdv_multiple: row.model.fdv_multiple,
    launch_probability: row.model.launch_probability,
    base_value_usd: row.model.base_value_usd,
    growth_factor: row.model.growth_factor,
    age_factor: row.model.age_factor,
    chain_factor: row.model.chain_factor,
    confidence: row.model.confidence,
    farm_steps: row.farm_steps,
    on_watchlist: watch.has(row.slug),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watch = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watch.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watch)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, value spread, farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows; the gate wants 100 to 4000`;
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
