import { useCallback, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import { Attribution, Btn, Card, H, RiskBadge, s, T, TokenIcon } from '@/components/ui'
import { C } from '@/constants/theme'
import { extractMint } from '@/lib/parse'
import { loadRecent, RecentScan } from '@/lib/history'

export function ScanTab() {
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [recent, setRecent] = useState<RecentScan[]>([])
  useFocusEffect(
    useCallback(() => {
      loadRecent().then(setRecent)
    }, []),
  )
  const go = (raw: string) => {
    const mint = extractMint(raw)
    if (!mint) return setErr('No Solana token address found in that text.')
    setErr(null)
    router.push({ pathname: '/token/[mint]', params: { mint } })
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={{ gap: 4 }}>
        <T style={{ fontSize: 26, fontWeight: '900' }}>
          Snap<T style={{ color: C.green, fontSize: 26, fontWeight: '900' }}>Guard</T>
        </T>
        <T muted>Scan before you ape. Rug checks for any Solana token in seconds.</T>
      </View>
      <Pressable
        onPress={() => router.push('/scan')}
        style={({ pressed }) => ({
          backgroundColor: C.green,
          borderRadius: 18,
          padding: 22,
          alignItems: 'center',
          gap: 6,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <T style={{ fontSize: 40, color: '#04130a' }}>⌗</T>
        <T style={{ color: '#04130a', fontWeight: '900', fontSize: 18 }}>Scan token QR</T>
        <T style={{ color: '#04130a', fontSize: 12 }}>Address, pump.fun, Jupiter, DexScreener or Solana Pay QR</T>
      </Pressable>
      <Card>
        <T muted>Or paste a mint address or link</T>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="e.g. DezXAZ8z7Pnrn… or https://pump.fun/coin/…"
          placeholderTextColor={C.dim}
          autoCapitalize="none"
          autoCorrect={false}
          style={s.input}
          onSubmitEditing={() => go(text)}
        />
        <View style={s.row}>
          <Btn
            title="Paste"
            kind="ghost"
            style={{ flex: 1 }}
            onPress={async () => {
              const c = await Clipboard.getStringAsync()
              setText(c)
              if (c) go(c)
            }}
          />
          <Btn title="Check risk" style={{ flex: 2 }} onPress={() => go(text)} />
        </View>
        {err ? <T style={{ color: C.red }}>{err}</T> : null}
      </Card>
      {recent.length > 0 && (
        <View style={{ gap: 8 }}>
          <H>Recent scans</H>
          {recent.map((r) => (
            <Pressable key={r.mint} onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: r.mint } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
                <TokenIcon uri={r.image} size={32} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontWeight: '800' }}>{r.symbol}</T>
                  <T muted style={{ fontSize: 12 }}>
                    {r.name} · {new Date(r.ts).toLocaleString()}
                  </T>
                </View>
                <RiskBadge level={r.level} score={r.score} />
              </Card>
            </Pressable>
          ))}
        </View>
      )}
      <Attribution />
    </ScrollView>
  )
}
