import { useState } from 'react'
import * as Clipboard from 'expo-clipboard'
import { Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Connection, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { Attribution, Btn, Card, ErrorText, H, Loading, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { useNetwork } from '@/features/network/use-network'
import { AppConfig } from '@/constants/app-config'
import { api } from '@/lib/api'
import { fmtPct, fmtUsd, short } from '@/lib/format'

const TOKEN_PROGRAM = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
const TOKEN_2022 = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
const mainnet = new Connection(AppConfig.mainnetRpc, 'confirmed')

async function loadHoldings(owner: string) {
  const pk = new PublicKey(owner)
  const [a, b] = await Promise.all([
    mainnet.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_PROGRAM }),
    mainnet.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_2022 }),
  ])
  const bal = new Map<string, number>()
  for (const acc of [...a.value, ...b.value]) {
    const info = (acc.account.data as any).parsed?.info
    const amt = Number(info?.tokenAmount?.uiAmount || 0)
    if (amt > 0) bal.set(info.mint, (bal.get(info.mint) || 0) + amt)
  }
  const mints = [...bal.keys()].slice(0, 60)
  const prices = mints.length ? await api.prices(mints) : {}
  return mints
    .map((m) => ({ mint: m, amount: bal.get(m)!, ...prices[m], valueUsd: (prices[m]?.priceUsd ?? 0) * bal.get(m)! }))
    .sort((x, y) => y.valueUsd - x.valueUsd)
}

export function WalletTab() {
  const { account, connect, disconnect, connection } = useMobileWallet()
  const { selectedNetwork, networks, setSelectedNetwork, getExplorerUrl } = useNetwork()
  const [status, setStatus] = useState<string | null>(null)
  const address = account?.address.toString()
  const balance = useQuery({
    queryKey: ['bal', selectedNetwork.id, address],
    queryFn: () => connection.getBalance(account!.address),
    enabled: !!account,
  })
  const holdings = useQuery({ queryKey: ['holdings', address], queryFn: () => loadHoldings(address!), enabled: !!address })

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={balance.isRefetching || holdings.isRefetching}
          onRefresh={() => {
            void balance.refetch()
            void holdings.refetch()
          }}
          tintColor={C.green}
        />
      }
    >
      <H>Wallet</H>
      <Card>
        <T muted style={{ fontSize: 12 }}>Network for signing (Mobile Wallet Adapter)</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {networks.map((n) => (
            <Btn
              key={n.id}
              title={n.label}
              kind={n.id === selectedNetwork.id ? 'primary' : 'ghost'}
              style={{ flex: 1 }}
              onPress={async () => {
                if (n.id === selectedNetwork.id) return
                if (account) await disconnect().catch(() => {})
                setSelectedNetwork(n)
              }}
            />
          ))}
        </View>
        <T muted style={{ fontSize: 11 }}>Mainnet enables real Jupiter swaps. Devnet is for testing the sign flow.</T>
      </Card>
      {account ? (
        <Card>
          <T muted style={{ fontSize: 12 }}>Connected · {selectedNetwork.label}</T>
          <Pressable onPress={() => Linking.openURL(getExplorerUrl('address/' + address))}>
            <T style={{ fontWeight: '800', fontSize: 16 }}>{short(address!, 6)} ↗</T>
          </Pressable>
          <T>
            Balance:{' '}
            {balance.data === undefined ? (balance.isError ? 'unable to load' : '…') : (balance.data / LAMPORTS_PER_SOL).toFixed(4) + ' SOL'}
          </T>
          {selectedNetwork.id === 'solana:devnet' ? (
            <Btn
              title="Get devnet SOL (copies address)"
              kind="ghost"
              onPress={async () => {
                await Clipboard.setStringAsync(address!)
                setStatus('Address copied. Paste it on faucet.solana.com, then pull to refresh.')
                void Linking.openURL('https://faucet.solana.com')
              }}
            />
          ) : null}
          <Btn title="Disconnect" kind="ghost" onPress={() => disconnect()} />
          {status ? <T muted style={{ fontSize: 12 }}>{status}</T> : null}
        </Card>
      ) : (
        <Card>
          <T>Connect your wallet to see your bags with live risk-ready prices, sign scan receipts and buy through Jupiter.</T>
          <Btn
            title="Connect wallet"
            onPress={() => connect().catch((e) => setStatus(e instanceof Error ? e.message : String(e)))}
          />
          {status ? <T style={{ color: C.red }}>{status}</T> : null}
        </Card>
      )}
      {account ? (
        <View style={{ gap: 8 }}>
          <H>Your bags (mainnet)</H>
          {holdings.isLoading ? <Loading label="Reading token accounts + CoinGecko prices…" /> : null}
          {holdings.error ? <ErrorText error={holdings.error} /> : null}
          {holdings.data && holdings.data.length === 0 ? <T muted>No SPL tokens on mainnet for this address.</T> : null}
          {holdings.data?.map((h) => (
            <Pressable key={h.mint} onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: h.mint } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', padding: 10 }}>
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '800' }}>{short(h.mint, 5)}</T>
                  <T muted style={{ fontSize: 12 }}>
                    {h.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} · {fmtUsd(h.priceUsd ?? null)} ·{' '}
                    <T style={{ color: (h.change24h ?? 0) >= 0 ? C.green : C.red, fontSize: 12 }}>{fmtPct(h.change24h ?? null)}</T>
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T style={{ fontWeight: '800' }}>{h.priceUsd ? fmtUsd(h.valueUsd) : 'no price'}</T>
                  <T style={{ color: C.accent, fontSize: 11 }}>Check risk ›</T>
                </View>
              </Card>
            </Pressable>
          ))}
          <Attribution />
        </View>
      ) : null}
    </ScrollView>
  )
}
