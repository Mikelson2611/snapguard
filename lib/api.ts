import { AppConfig } from '@/constants/app-config'

export type Signal = { key: string; level: 'good' | 'warn' | 'bad'; title: string; detail: string }
export type Pool = {
  address: string
  name: string
  dex: string | null
  baseTokenAddress: string | null
  baseTokenImage?: string | null
  symbol?: string | null
  priceUsd: number | null
  liquidityUsd: number | null
  fdvUsd: number | null
  marketCapUsd: number | null
  createdAt: string
  change: { m5: number | null; h1: number | null; h6: number | null; h24: number | null }
  volume: { h1: number | null; h24: number | null }
  txns?: Record<string, { buys: number; sells: number }>
}
export type TokenScan = {
  address: string
  name: string
  symbol: string
  decimals: number
  image: string | null
  priceUsd: number | null
  fdvUsd: number | null
  marketCapUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  change24h: number | null
  security: {
    mintAuthority: string
    freezeAuthority: string
    honeypot: string
    gtScore: number | null
    holderCount: number | null
    developerHoldingPct: number | null
  } | null
  links: { websites: string[]; twitter: string | null; telegram: string | null } | null
  pools: Pool[]
  topHolders: { rank: number; address: string; label: string | null; percentage: number | null; valueUsd: number | null }[]
  risk: { score: number; level: 'LOW' | 'MEDIUM' | 'HIGH'; signals: Signal[] }
  fetchedAt: string
}
export type PriceMap = Record<string, { priceUsd: number | null; change24h: number | null; liquidityUsd: number | null }>

async function get<T>(path: string): Promise<T> {
  const res = await fetch(AppConfig.proxyUrl + path)
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error || 'Request failed (' + res.status + ')')
  return body as T
}

export const api = {
  scan: (mint: string) => get<TokenScan>('/v1/scan/' + mint),
  prices: async (mints: string[]) => {
    const out: PriceMap = {}
    for (let i = 0; i < mints.length; i += 30) {
      const r = await get<{ prices: PriceMap }>('/v1/prices?addresses=' + mints.slice(i, i + 30).join(','))
      Object.assign(out, r.prices)
    }
    return out
  },
  trending: () => get<{ pools: Pool[] }>('/v1/trending').then((r) => r.pools),
  search: (q: string) => get<{ pools: Pool[] }>('/v1/search?q=' + encodeURIComponent(q)).then((r) => r.pools),
  ohlcv: (pool: string) => get<{ candles: { t: number; c: number }[] }>('/v1/ohlcv/' + pool + '?tf=hour').then((r) => r.candles),
}
