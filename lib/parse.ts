const B58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g
const SKIP = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'])

/**
 * Pull a Solana mint (or pool) address out of anything a trader scans or pastes:
 * a raw address, a solana: / Solana Pay URI, or a pump.fun, Jupiter, DexScreener,
 * Birdeye, GeckoTerminal or Solscan link.
 */
export function extractMint(input: string): string | null {
  const text = (input || '').trim()
  if (!text) return null
  const spl = text.match(/[?&]spl-token=([1-9A-HJ-NP-Za-km-z]{32,44})/)
  if (spl) return spl[1]
  const outMint = text.match(/[?&](?:outputMint|outputCurrency|address|token)=([1-9A-HJ-NP-Za-km-z]{32,44})/)
  if (outMint) return outMint[1]
  const all = (text.match(B58) || []).filter((m) => !SKIP.has(m))
  if (all.length) return all[all.length - 1]
  const any = text.match(B58)
  return any ? any[0] : null
}
