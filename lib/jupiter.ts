import { VersionedTransaction } from '@solana/web3.js'
import { fromBase64 } from './format'

export const SOL_MINT = 'So11111111111111111111111111111111111111112'
const JUP = 'https://lite-api.jup.ag/swap/v1'

export type JupQuote = {
  inAmount: string
  outAmount: string
  priceImpactPct: string
  slippageBps: number
  routePlan: { swapInfo: { label: string } }[]
  [k: string]: unknown
}

export async function getQuote(outputMint: string, lamports: number, slippageBps = 300): Promise<JupQuote> {
  const res = await fetch(
    JUP + '/quote?inputMint=' + SOL_MINT + '&outputMint=' + outputMint + '&amount=' + lamports + '&slippageBps=' + slippageBps,
  )
  const body = await res.json()
  if (!res.ok || body.error) throw new Error(body.error || 'No route found on Jupiter')
  return body
}

export async function buildSwap(quote: JupQuote, userPublicKey: string): Promise<VersionedTransaction> {
  const res = await fetch(JUP + '/swap', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quoteResponse: quote, userPublicKey, dynamicComputeUnitLimit: true, prioritizationFeeLamports: 'auto' }),
  })
  const body = await res.json()
  if (!res.ok || !body.swapTransaction) throw new Error(body.error || 'Jupiter could not build the swap')
  return VersionedTransaction.deserialize(fromBase64(body.swapTransaction))
}
