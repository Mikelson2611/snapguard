import { useEffect, useState } from 'react'
import { Alert, Linking, Pressable, ScrollView, Share, TextInput, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import * as Haptics from 'expo-haptics'
import bs58 from 'bs58'
import { PublicKey, TransactionMessage, VersionedTransaction } from '@solana/web3.js'
import { createMemoInstruction } from '@solana/spl-memo'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Attribution, Btn, Card, ErrorText, H, Loading, RiskBadge, s, T, TokenIcon } from '@/components/ui'
import { Sparkline } from '@/components/sparkline'
import { useAlerts } from '@/components/alerts-provider'
import { C, levelColor } from '@/constants/theme'
import { useNetwork } from '@/features/network/use-network'
import { api, TokenScan } from '@/lib/api'
import { AlertKind, kindLabel } from '@/lib/alerts'
import { pushRecent } from '@/lib/history'
import { buildSwap, getQuote, JupQuote } from '@/lib/jupiter'
import { fmtAge, fmtPct, fmtUsd, short } from '@/lib/format'

export default function TokenScreen() {
  const { mint } = useLocalSearchParams<{ mint: string }>()
  const q = useQuery({ queryKey: ['scan', mint], queryFn: () => api.scan(mint!), enabled: !!mint })
  const t = q.data
  const insets = useSafeAreaInsets()
  useEffect(() => {
    if (t) {
      void pushRecent(t)
      void Haptics.notificationAsync(
        t.risk.level === 'HIGH' ? Haptics.NotificationFeedbackType.Error : t.risk.level === 'MEDIUM' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
      )
    }
  }, [t])

  if (q.isLoading) return <Loading label="Running risk check on CoinGecko onchain data…" />
  if (q.error || !t)
    return (
      <View style={{ padding: 16, gap: 10 }}>
        <ErrorText error={q.error || 'Not found'} />
        <T muted>{mint}</T>
        <Btn title="Retry" onPress={() => q.refetch()} />
      </View>
    )
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 + insets.bottom }}>
      <Stack.Screen options={{ title: t.symbol + ' risk check' }} />
      <View style={s.row}>
        <TokenIcon uri={t.image} size={48} />
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 20, fontWeight: '900' }}>{t.name}</T>
          <T muted style={{ fontSize: 12 }}>
            {t.symbol} · {short(t.address, 6)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={{ fontSize: 18, fontWeight: '800' }}>{fmtUsd(t.priceUsd)}</T>
          <T style={{ color: (t.change24h ?? 0) >= 0 ? C.green : C.red }}>{fmtPct(t.change24h)} 24h</T>
        </View>
      </View>

      <Card style={{ borderColor: levelColor(t.risk.level) }}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <RiskBadge level={t.risk.level} score={t.risk.score} big />
          <T muted style={{ fontSize: 11 }}>score 0 safe → 100 danger</T>
        </View>
        <T style={{ fontWeight: '700' }}>{verdictLine(t)}</T>
        {t.risk.signals.map((sg) => (
          <View key={sg.key} style={{ flexDirection: 'row', gap: 8 }}>
            <T style={{ color: levelColor(sg.level), fontWeight: '900' }}>{sg.level === 'good' ? '✓' : sg.level === 'warn' ? '!' : '✕'}</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>{sg.title}</T>
              <T muted style={{ fontSize: 12 }}>{sg.detail}</T>
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
          <Metric label="Liquidity" value={fmtUsd(t.liquidityUsd)} />
          <Metric label="Market cap" value={fmtUsd(t.marketCapUsd ?? t.fdvUsd)} />
          <Metric label="Volume 24h" value={fmtUsd(t.volume24hUsd)} />
          <Metric label="Holders" value={t.security?.holderCount?.toLocaleString('en-US') ?? '—'} />
        </View>
        {t.pools[0] ? <PriceChart pool={t.pools[0].address} /> : null}
      </Card>

      <AlertForm t={t} />
      <TradeCard t={t} />
      <ProofCard t={t} />

      <Btn
        title="Share verdict"
        kind="ghost"
        onPress={() =>
          Share.share({
            message: t.symbol + ' (' + t.address + ')\nSnapGuard: ' + t.risk.level + ' RISK ' + t.risk.score + '/100\n' +
              t.risk.signals.filter((x) => x.level !== 'good').map((x) => '• ' + x.title).join('\n') +
              '\nData provided by CoinGecko',
          })
        }
      />

      {t.pools.length > 0 && (
        <Card>
          <H style={{ fontSize: 15 }}>Top pools</H>
          {t.pools.map((p) => (
            <View key={p.address} style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700' }}>{p.name}</T>
                <T muted style={{ fontSize: 11 }}>
                  {p.dex} · age {fmtAge(p.createdAt)} · 1h {p.txns?.h1?.buys ?? 0}B/{p.txns?.h1?.sells ?? 0}S
                </T>
              </View>
              <T>{fmtUsd(p.liquidityUsd)}</T>
            </View>
          ))}
        </Card>
      )}
      {t.topHolders.length > 0 && (
        <Card>
          <H style={{ fontSize: 15 }}>Top holders</H>
          {t.topHolders.slice(0, 8).map((h) => (
            <View key={h.address} style={[s.row, { justifyContent: 'space-between' }]}>
              <T muted>
                #{h.rank} {h.label || short(h.address, 5)}
              </T>
              <T style={{ fontWeight: '700', color: (h.percentage ?? 0) > 10 ? C.yellow : C.text }}>{h.percentage?.toFixed(2)}%</T>
            </View>
          ))}
        </Card>
      )}
      <Pressable onPress={() => Linking.openURL('https://www.geckoterminal.com/solana/tokens/' + t.address)}>
        <T style={{ color: C.accent, textAlign: 'center' }}>Open on GeckoTerminal ↗</T>
      </Pressable>
      <T muted style={{ fontSize: 11, textAlign: 'center' }}>Checked {new Date(t.fetchedAt).toLocaleString()} · not financial advice</T>
      <Attribution />
    </ScrollView>
  )
}

function verdictLine(t: TokenScan) {
  const bad = t.risk.signals.filter((x) => x.level === 'bad').length
  const warn = t.risk.signals.filter((x) => x.level === 'warn').length
  if (t.risk.level === 'HIGH') return 'Danger: ' + bad + ' red flag(s). Most traders should skip this one.'
  if (t.risk.level === 'MEDIUM') return 'Caution: ' + (bad + warn) + ' issue(s). If you buy, size small and set a rug alert.'
  return 'No major red flags found' + (warn ? ' (' + warn + ' minor warning' + (warn > 1 ? 's' : '') + ')' : '') + '.'
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: '50%' }}>
      <T muted style={{ fontSize: 11 }}>{label}</T>
      <T style={{ fontWeight: '800', fontSize: 16 }}>{value}</T>
    </View>
  )
}

function PriceChart({ pool }: { pool: string }) {
  const q = useQuery({ queryKey: ['ohlcv', pool], queryFn: () => api.ohlcv(pool) })
  if (!q.data?.length) return null
  return (
    <View style={{ gap: 4, marginTop: 6 }}>
      <T muted style={{ fontSize: 11 }}>Main pool · last {q.data.length}h (hourly close)</T>
      <Sparkline values={q.data.map((c) => c.c)} />
    </View>
  )
}

function AlertForm({ t }: { t: TokenScan }) {
  const { add } = useAlerts()
  const [kind, setKind] = useState<AlertKind>('liqBelow')
  const base = kind === 'liqBelow' ? t.liquidityUsd : t.priceUsd
  const suggest = (k: AlertKind) => {
    const b = k === 'liqBelow' ? t.liquidityUsd : t.priceUsd
    if (!b) return ''
    const v = k === 'above' ? b * 1.3 : k === 'below' ? b * 0.75 : b * 0.5
    return String(Number(v.toPrecision(4)))
  }
  const [target, setTarget] = useState(suggest('liqBelow'))
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <Card>
      <H style={{ fontSize: 15 }}>Set alert</H>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {(['above', 'below', 'liqBelow'] as AlertKind[]).map((k) => (
          <Btn
            key={k}
            title={k === 'above' ? 'Price ↑' : k === 'below' ? 'Price ↓' : 'Rug (liq ↓)'}
            kind={k === kind ? 'primary' : 'ghost'}
            style={{ flex: 1, paddingVertical: 8 }}
            onPress={() => {
              setKind(k)
              setTarget(suggest(k))
            }}
          />
        ))}
      </View>
      <T muted style={{ fontSize: 12 }}>
        {kindLabel[kind]} (USD) · now {fmtUsd(base)}
      </T>
      <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" style={s.input} placeholderTextColor={C.dim} />
      <Btn
        title="Arm alert"
        onPress={async () => {
          const v = Number(target)
          if (!isFinite(v) || v <= 0) return setMsg('Enter a valid USD number.')
          const ok = await add({ mint: t.address, symbol: t.symbol, image: t.image, kind, target: v })
          setMsg(ok ? 'Armed. You will get a phone notification when it crosses.' : 'Saved, but notifications are blocked. Enable them in Android settings.')
        }}
      />
      {msg ? <T muted style={{ fontSize: 12 }}>{msg}</T> : null}
    </Card>
  )
}

function TradeCard({ t }: { t: TokenScan }) {
  const { account, connect, connection, signAndSendTransactions } = useMobileWallet()
  const { isMainnet, getExplorerUrl } = useNetwork()
  const [sol, setSol] = useState(0.05)
  const [quote, setQuote] = useState<JupQuote | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null)

  if (!isMainnet)
    return (
      <Card>
        <H style={{ fontSize: 15 }}>Buy with Jupiter</H>
        <T muted style={{ fontSize: 12 }}>Real swaps run on mainnet. Switch to Mainnet in the Wallet tab to buy {t.symbol} through your wallet.</T>
      </Card>
    )

  const doQuote = async (amount: number) => {
    setSol(amount)
    setQuote(null)
    setMsg(null)
    setBusy(true)
    try {
      setQuote(await getQuote(t.address, Math.round(amount * 1e9)))
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }
  const execute = async () => {
    if (!quote) return
    setBusy(true)
    setMsg(null)
    try {
      const acc = account ?? (await connect())
      const tx = await buildSwap(quote, acc.address.toString())
      const { context } = await connection.getLatestBlockhashAndContext()
      const sig = await signAndSendTransactions(tx, context.slot)
      setMsg({ ok: true, text: 'Swap sent: ' + short(String(sig), 8), url: getExplorerUrl('tx/' + sig) })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }
  const out = quote ? Number(quote.outAmount) / 10 ** t.decimals : 0
  return (
    <Card>
      <H style={{ fontSize: 15 }}>Buy {t.symbol} with Jupiter</H>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0.05, 0.1, 0.25, 0.5].map((a) => (
          <Btn key={a} title={a + ' SOL'} kind={quote && sol === a ? 'primary' : 'ghost'} style={{ flex: 1, paddingVertical: 8 }} onPress={() => doQuote(a)} />
        ))}
      </View>
      {quote ? (
        <View style={{ gap: 2 }}>
          <T>
            ≈ {out.toLocaleString('en-US', { maximumFractionDigits: 2 })} {t.symbol}
          </T>
          <T muted style={{ fontSize: 12 }}>
            Price impact {(Number(quote.priceImpactPct) * 100).toFixed(2)}% · slippage {quote.slippageBps / 100}% · via{' '}
            {[...new Set(quote.routePlan.map((r) => r.swapInfo.label))].join(' → ')}
          </T>
        </View>
      ) : null}
      <Btn
        title={t.risk.level === 'HIGH' ? 'Buy anyway (HIGH risk)' : 'Sign & buy in wallet'}
        kind={t.risk.level === 'HIGH' ? 'danger' : 'primary'}
        disabled={!quote}
        loading={busy}
        onPress={() => {
          if (t.risk.level === 'HIGH')
            Alert.alert('High risk token', 'SnapGuard found red flags. Buy anyway?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Buy', style: 'destructive', onPress: execute },
            ])
          else void execute()
        }}
      />
      {msg ? (
        <Pressable disabled={!msg.url} onPress={() => msg.url && Linking.openURL(msg.url)}>
          <T style={{ color: msg.ok ? C.green : C.red, fontSize: 12 }}>
            {msg.text}
            {msg.url ? ' ↗' : ''}
          </T>
        </Pressable>
      ) : null}
      <T muted style={{ fontSize: 10 }}>Quotes & routing by Jupiter. Price data by CoinGecko.</T>
    </Card>
  )
}

/** Wallet-signed proof of the scan: off-chain signed receipt, or an on-chain memo of the verdict. */
function ProofCard({ t }: { t: TokenScan }) {
  const { account, connect, connection, signMessages, signAndSendTransactions } = useMobileWallet()
  const { getExplorerUrl, selectedNetwork } = useNetwork()
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null)
  const receipt = () =>
    'SnapGuard scan receipt\nToken: ' + t.symbol + ' ' + t.address + '\nVerdict: ' + t.risk.level + ' RISK ' + t.risk.score + '/100\nPrice: ' +
    fmtUsd(t.priceUsd) + ' Liquidity: ' + fmtUsd(t.liquidityUsd) + '\nChecked: ' + t.fetchedAt + '\nData provided by CoinGecko'

  const run = async (kind: 'sign' | 'memo') => {
    setBusy(kind)
    setMsg(null)
    try {
      const acc = account ?? (await connect())
      if (kind === 'sign') {
        const signed = await signMessages(new TextEncoder().encode(receipt()))
        const sig = signed.slice(signed.length - 64)
        setMsg({ ok: true, text: 'Signed by ' + short(acc.address.toString(), 4) + ' · sig ' + short(bs58.encode(sig), 8) })
      } else {
        const { context: { slot }, value: bh } = await connection.getLatestBlockhashAndContext()
        const memo = 'SnapGuard ' + t.symbol + ' ' + t.address + ' ' + t.risk.level + ' ' + t.risk.score + '/100 (CoinGecko data)'
        const message = new TransactionMessage({
          payerKey: new PublicKey(acc.address.toString()),
          recentBlockhash: bh.blockhash,
          instructions: [createMemoInstruction(memo)],
        }).compileToLegacyMessage()
        const sig = await signAndSendTransactions(new VersionedTransaction(message), slot)
        await connection.confirmTransaction({ signature: String(sig), ...bh }, 'confirmed')
        setMsg({ ok: true, text: 'Verdict logged on ' + selectedNetwork.label + ': ' + short(String(sig), 8), url: getExplorerUrl('tx/' + sig) })
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(null)
    }
  }
  return (
    <Card>
      <H style={{ fontSize: 15 }}>Prove your call</H>
      <T muted style={{ fontSize: 12 }}>
        Sign this verdict with your wallet so your group knows the call is really yours, or log it on-chain as a memo ({selectedNetwork.label}).
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="Sign receipt" kind="ghost" style={{ flex: 1 }} loading={busy === 'sign'} onPress={() => run('sign')} />
        <Btn title="Log on-chain" kind="ghost" style={{ flex: 1 }} loading={busy === 'memo'} onPress={() => run('memo')} />
      </View>
      {msg ? (
        <Pressable disabled={!msg.url} onPress={() => msg.url && Linking.openURL(msg.url)}>
          <T style={{ color: msg.ok ? C.green : C.red, fontSize: 12 }}>
            {msg.text}
            {msg.url ? ' ↗' : ''}
          </T>
        </Pressable>
      ) : null}
    </Card>
  )
}
