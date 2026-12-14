// SnapGuard proxy: keeps the CoinGecko API key server-side.
// The Android app only ever talks to this Worker.
const ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const ATTRIBUTION = { text: 'Data provided by CoinGecko', url: 'https://www.coingecko.com/en/api' };

function json(data, status = 200, maxAge = 20) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + maxAge, 'access-control-allow-origin': '*' },
  });
}

async function cg(env, path) {
  const base = env.CG_BASE || 'https://pro-api.coingecko.com/api/v3';
  const headers = { accept: 'application/json' };
  if (env.COINGECKO_API_KEY) headers['x-cg-pro-api-key'] = env.COINGECKO_API_KEY;
  const res = await fetch(base + path, { headers, cf: { cacheTtl: 20, cacheEverything: true } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('coingecko ' + res.status);
  return res.json();
}

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

function poolSummary(p, tokensById = {}) {
  const a = p.attributes;
  const rel = p.relationships || {};
  const baseId = rel.base_token?.data?.id || '';
  const base = tokensById[baseId];
  return {
    address: a.address,
    name: a.name,
    dex: rel.dex?.data?.id || null,
    baseTokenAddress: baseId.replace('solana_', '') || null,
    baseTokenImage: base?.attributes?.image_url || null,
    priceUsd: num(a.base_token_price_usd),
    liquidityUsd: num(a.reserve_in_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    createdAt: a.pool_created_at,
    change: { m5: num(a.price_change_percentage?.m5), h1: num(a.price_change_percentage?.h1), h6: num(a.price_change_percentage?.h6), h24: num(a.price_change_percentage?.h24) },
    txns: a.transactions,
    volume: { h1: num(a.volume_usd?.h1), h24: num(a.volume_usd?.h24) },
  };
}

function hoursSince(iso) {
  if (!iso) return null;
  return (Date.now() - new Date(iso).getTime()) / 36e5;
}

// Plain-language risk engine. Each signal: level good | warn | bad.
export function assessRisk({ info, token, pools }) {
  const s = [];
  const add = (key, level, title, detail, points) => s.push({ key, level, title, detail, points });
  if (info) {
    if (info.mint_authority === 'yes') add('mint', 'bad', 'Dev can still mint', 'Mint authority is enabled: new supply can be printed and dumped on you.', 25);
    else if (info.mint_authority === 'no') add('mint', 'good', 'Mint authority revoked', 'Nobody can print more of this token.', 0);
    if (info.freeze_authority === 'yes') add('freeze', 'bad', 'Dev can freeze wallets', 'Freeze authority is enabled: your tokens could be frozen so you cannot sell.', 25);
    else if (info.freeze_authority === 'no') add('freeze', 'good', 'Freeze authority revoked', 'Your tokens cannot be frozen by the creator.', 0);
    if (info.is_honeypot === 'yes') add('honeypot', 'bad', 'Flagged as honeypot', 'CoinGecko flags this token as a honeypot: buys may not be sellable.', 40);
    const top10 = num(info.holders?.distribution_percentage?.top_10);
    if (top10 !== null) {
      if (top10 > 50) add('top10', 'bad', 'Top 10 wallets hold ' + top10.toFixed(1) + '%', 'Very concentrated supply. A few wallets can crash the price.', 20);
      else if (top10 > 30) add('top10', 'warn', 'Top 10 wallets hold ' + top10.toFixed(1) + '%', 'Fairly concentrated supply (includes pools and exchanges).', 8);
      else add('top10', 'good', 'Top 10 wallets hold ' + top10.toFixed(1) + '%', 'Supply is reasonably spread out.', 0);
    }
    const holders = num(info.holders?.count);
    if (holders !== null) {
      if (holders < 300) add('holders', 'bad', holders + ' holders', 'Very few holders. Easy to manipulate.', 12);
      else if (holders < 2000) add('holders', 'warn', holders.toLocaleString('en-US') + ' holders', 'Small holder base.', 5);
      else add('holders', 'good', holders.toLocaleString('en-US') + ' holders', 'Broad holder base.', 0);
    }
    const dev = num(info.developer_holding_percentage);
    if (dev !== null && dev > 20) add('dev', 'bad', 'Dev holds ' + dev.toFixed(1) + '%', 'The creator wallet holds a big bag it can sell.', 15);
    else if (dev !== null && dev > 5) add('dev', 'warn', 'Dev holds ' + dev.toFixed(1) + '%', 'The creator wallet still holds a notable share.', 6);
    const gt = num(info.gt_score);
    if (gt !== null && gt < 30) add('gt', 'warn', 'Low GeckoTerminal score (' + gt.toFixed(0) + ')', 'Weak pool, transaction, holder or info quality.', 6);
  }
  const liq = num(token?.total_reserve_in_usd);
  if (liq !== null) {
    if (liq < 10000) add('liq', 'bad', 'Liquidity $' + Math.round(liq).toLocaleString('en-US'), 'Very thin liquidity: big slippage and easy rug.', 20);
    else if (liq < 50000) add('liq', 'warn', 'Liquidity $' + Math.round(liq).toLocaleString('en-US'), 'Thin liquidity: size your buy small.', 8);
    else add('liq', 'good', 'Liquidity $' + Math.round(liq).toLocaleString('en-US'), 'Healthy liquidity across pools.', 0);
  } else add('liq', 'bad', 'No liquidity found', 'CoinGecko found no tradable pool for this token.', 30);
  const oldest = pools.map((p) => hoursSince(p.createdAt)).filter((h) => h !== null).sort((a, b) => b - a)[0];
  if (oldest !== undefined) {
    const label = oldest < 48 ? oldest.toFixed(1) + ' hours' : Math.floor(oldest / 24) + ' days';
    if (oldest < 24) add('age', 'bad', 'Pool is ' + label + ' old', 'Brand-new token. Most rugs happen in the first day.', 15);
    else if (oldest < 24 * 7) add('age', 'warn', 'Pool is ' + label + ' old', 'Young token. Still early and volatile.', 6);
    else add('age', 'good', 'Pool is ' + label + ' old', 'Has survived more than a week.', 0);
  }
  const top = pools[0];
  if (top?.txns?.h1) {
    const b = top.txns.h1.buys || 0, sl = top.txns.h1.sells || 0;
    if (b + sl >= 20) {
      const ratio = sl / (b + sl);
      if (ratio > 0.65) add('sell', 'warn', 'Sell pressure: ' + Math.round(ratio * 100) + '% sells (1h)', sl + ' sells vs ' + b + ' buys in the last hour on the main pool.', 8);
      else add('sell', 'good', 'Order flow: ' + Math.round((1 - ratio) * 100) + '% buys (1h)', b + ' buys vs ' + sl + ' sells in the last hour.', 0);
    }
  }
  if (top?.change?.h24 !== null && top?.change?.h24 !== undefined && top.change.h24 < -40) add('dump', 'warn', 'Down ' + Math.abs(top.change.h24).toFixed(0) + '% in 24h', 'Heavy drawdown in the last day.', 8);
  const score = Math.min(100, s.reduce((t, x) => t + x.points, 0));
  const level = score >= 45 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
  const order = { bad: 0, warn: 1, good: 2 };
  s.sort((a, b) => order[a.level] - order[b.level]);
  return { score, level, signals: s.map(({ points, ...r }) => r) };
}

async function scan(env, addr) {
  let [tok, info, poolsRes, holdersRes] = await Promise.all([
    cg(env, '/onchain/networks/solana/tokens/' + addr),
    cg(env, '/onchain/networks/solana/tokens/' + addr + '/info'),
    cg(env, '/onchain/networks/solana/tokens/' + addr + '/pools?page=1'),
    cg(env, '/onchain/networks/solana/tokens/' + addr + '/top_holders').catch(() => null),
  ]);
  if (!tok) {
    // Maybe the user scanned a pool/pair address: resolve to its base token.
    const pool = await cg(env, '/onchain/networks/solana/pools/' + addr);
    const baseId = pool?.data?.relationships?.base_token?.data?.id;
    if (baseId) return scan(env, baseId.replace('solana_', ''));
    return null;
  }
  const t = tok.data.attributes;
  const ia = info?.data?.attributes || null;
  const pools = (poolsRes?.data || []).slice(0, 5).map((p) => poolSummary(p));
  const holders = (holdersRes?.data?.attributes?.holders || []).slice(0, 10).map((h) => ({ rank: h.rank, address: h.address, label: h.label, percentage: num(h.percentage), valueUsd: num(h.value) }));
  return {
    address: t.address,
    name: t.name,
    symbol: t.symbol,
    decimals: t.decimals,
    image: ia?.image_url || t.image_url || null,
    coingeckoId: t.coingecko_coin_id,
    priceUsd: num(t.price_usd),
    fdvUsd: num(t.fdv_usd),
    marketCapUsd: num(t.market_cap_usd),
    liquidityUsd: num(t.total_reserve_in_usd),
    volume24hUsd: num(t.volume_usd?.h24),
    change24h: pools[0]?.change?.h24 ?? null,
    security: ia ? { mintAuthority: ia.mint_authority, freezeAuthority: ia.freeze_authority, honeypot: ia.is_honeypot, gtScore: num(ia.gt_score), gtVerified: ia.gt_verified, holderCount: num(ia.holders?.count), distribution: ia.holders?.distribution_percentage || null, developerHoldingPct: num(ia.developer_holding_percentage) } : null,
    links: ia ? { websites: ia.websites || [], twitter: ia.twitter_handle, telegram: ia.telegram_handle } : null,
    pools,
    topHolders: holders,
    risk: assessRisk({ info: ia, token: t, pools }),
    attribution: ATTRIBUTION,
    fetchedAt: new Date().toISOString(),
  };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const parts = url.pathname.split('/').filter(Boolean);
    try {
      if (parts[0] !== 'v1') return json({ ok: true, service: 'snapguard-proxy', attribution: ATTRIBUTION, routes: ['/v1/scan/:mint', '/v1/prices?addresses=', '/v1/trending', '/v1/search?q=', '/v1/ohlcv/:pool'] });
      if (parts[1] === 'scan' && ADDR.test(parts[2] || '')) {
        const data = await scan(env, parts[2]);
        return data ? json(data) : json({ error: 'Token not found on Solana in CoinGecko onchain data', attribution: ATTRIBUTION }, 404);
      }
      if (parts[1] === 'prices') {
        const list = (url.searchParams.get('addresses') || '').split(',').filter((a) => ADDR.test(a)).slice(0, 30);
        if (!list.length) return json({ error: 'addresses required' }, 400);
        const r = await cg(env, '/onchain/simple/networks/solana/token_price/' + list.join(',') + '?include_24hr_price_change=true&include_total_reserve_in_usd=true');
        const a = r?.data?.attributes || {};
        const out = {};
        for (const m of list) out[m] = { priceUsd: num(a.token_prices?.[m]), change24h: num(a.h24_price_change_percentage?.[m]), liquidityUsd: num(a.total_reserve_in_usd?.[m]) };
        return json({ prices: out, attribution: ATTRIBUTION, fetchedAt: new Date().toISOString() }, 200, 15);
      }
      if (parts[1] === 'trending') {
        const r = await cg(env, '/onchain/networks/solana/trending_pools?page=1&include=base_token&duration=' + (url.searchParams.get('duration') || '1h'));
        const byId = Object.fromEntries((r?.included || []).map((t) => [t.id, t]));
        return json({ pools: (r?.data || []).slice(0, 20).map((p) => ({ ...poolSummary(p, byId), symbol: byId[p.relationships?.base_token?.data?.id]?.attributes?.symbol || null })), attribution: ATTRIBUTION }, 200, 60);
      }
      if (parts[1] === 'search') {
        const q = (url.searchParams.get('q') || '').slice(0, 60);
        if (!q) return json({ error: 'q required' }, 400);
        const r = await cg(env, '/onchain/search/pools?network=solana&include=base_token&query=' + encodeURIComponent(q));
        const byId = Object.fromEntries((r?.included || []).map((t) => [t.id, t]));
        return json({ pools: (r?.data || []).slice(0, 15).map((p) => ({ ...poolSummary(p, byId), symbol: byId[p.relationships?.base_token?.data?.id]?.attributes?.symbol || null })), attribution: ATTRIBUTION }, 200, 60);
      }
      if (parts[1] === 'ohlcv' && ADDR.test(parts[2] || '')) {
        const tf = ['minute', 'hour', 'day'].includes(url.searchParams.get('tf')) ? url.searchParams.get('tf') : 'hour';
        const agg = tf === 'minute' ? 15 : 1;
        const r = await cg(env, '/onchain/networks/solana/pools/' + parts[2] + '/ohlcv/' + tf + '?aggregate=' + agg + '&limit=48&currency=usd');
        const list = (r?.data?.attributes?.ohlcv_list || []).map((c) => ({ t: c[0], o: c[1], h: c[2], l: c[3], c: c[4], v: c[5] })).reverse();
        return json({ candles: list, attribution: ATTRIBUTION }, 200, 60);
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 502, 0);
    }
  },
};
