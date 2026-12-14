import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Attribution, Card, ErrorText, H, Loading, s, T, TokenIcon } from '@/components/ui'
import { C } from '@/constants/theme'
import { api, Pool } from '@/lib/api'
import { fmtAge, fmtPct, fmtUsd } from '@/lib/format'

export function TrendingTab() {
  const [q, setQ] = useState('')
  const [submitted, setSubmitted] = useState('')
  const trending = useQuery({ queryKey: ['trending'], queryFn: api.trending, refetchInterval: 60_000 })
  const search = useQuery({ queryKey: ['search', submitted], queryFn: () => api.search(submitted), enabled: !!submitted })
  const active = submitted ? search : trending
  return (
    <FlatList
      data={active.data || []}
      keyExtractor={(p) => p.address}
      contentContainerStyle={{ padding: 16, gap: 8 }}
      refreshControl={<RefreshControl refreshing={active.isRefetching} onRefresh={() => void active.refetch()} tintColor={C.green} />}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 6 }}>
          <H>{submitted ? 'Results for "' + submitted + '"' : 'Trending on Solana (1h)'}</H>
          <TextInput
            value={q}
            onChangeText={(t) => {
              setQ(t)
              if (!t) setSubmitted('')
            }}
            onSubmitEditing={() => setSubmitted(q.trim())}
            placeholder="Search ticker or name…"
            placeholderTextColor={C.dim}
            returnKeyType="search"
            style={s.input}
          />
          {active.isLoading ? <Loading label="Loading pools from CoinGecko…" /> : null}
          {active.error ? <ErrorText error={active.error} /> : null}
        </View>
      }
      ListFooterComponent={<Attribution />}
      renderItem={({ item }) => <PoolRow p={item} />}
    />
  )
}

function PoolRow({ p }: { p: Pool }) {
  const ch = p.change.h24
  return (
    <Pressable
      disabled={!p.baseTokenAddress}
      onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: p.baseTokenAddress! } })}
    >
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
        <TokenIcon uri={p.baseTokenImage} size={34} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '800' }}>{p.name}</T>
          <T muted style={{ fontSize: 12 }}>
            Liq {fmtUsd(p.liquidityUsd)} · Vol {fmtUsd(p.volume.h24)} · Age {fmtAge(p.createdAt)}
            {p.dex ? ' · ' + p.dex : ''}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={{ fontWeight: '700' }}>{fmtUsd(p.priceUsd)}</T>
          <T style={{ color: (ch ?? 0) >= 0 ? C.green : C.red, fontSize: 12 }}>{fmtPct(ch)}</T>
        </View>
      </Card>
    </Pressable>
  )
}
