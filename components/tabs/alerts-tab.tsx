import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { Attribution, Btn, Card, H, T, TokenIcon } from '@/components/ui'
import { useAlerts } from '@/components/alerts-provider'
import { C } from '@/constants/theme'
import { kindLabel } from '@/lib/alerts'
import { fmtUsd } from '@/lib/format'

export function AlertsTab() {
  const { alerts, remove, rearm, checkNow, lastRun } = useAlerts()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <H>Price & rug alerts</H>
      <T muted style={{ fontSize: 12 }}>
        Live CoinGecko prices are checked every 60s while SnapGuard is open and in the background by Android (about every 15
        min). Alerts arrive as phone notifications; tap one to re-check risk and trade.
      </T>
      <Btn
        title="Check all alerts now"
        kind="ghost"
        loading={busy}
        onPress={async () => {
          setBusy(true)
          try {
            const r = await checkNow()
            setMsg('Checked ' + r.checked + ' armed alert(s), ' + r.fired + ' fired.')
          } catch (e) {
            setMsg('Check failed: ' + (e instanceof Error ? e.message : String(e)))
          } finally {
            setBusy(false)
          }
        }}
      />
      {msg ? <T muted>{msg}</T> : lastRun ? <T muted style={{ fontSize: 12 }}>Last check {new Date(lastRun).toLocaleTimeString()}</T> : null}
      {alerts.length === 0 ? (
        <Card>
          <T>No alerts yet.</T>
          <T muted>Scan a token, then tap “Set alert” to watch its price or get warned if liquidity gets pulled.</T>
        </Card>
      ) : null}
      {alerts.map((a) => {
        const fired = !!a.triggeredAt
        return (
          <Card key={a.id} style={{ borderColor: fired ? C.yellow : C.border }}>
            <Pressable
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              onPress={() => router.push({ pathname: '/token/[mint]', params: { mint: a.mint } })}
            >
              <TokenIcon uri={a.image} size={30} />
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '800' }}>
                  {a.symbol} · {kindLabel[a.kind]} {fmtUsd(a.target)}
                </T>
                <T muted style={{ fontSize: 12 }}>
                  Now {fmtUsd(a.lastValue ?? null)}
                  {a.lastCheckedAt ? ' · checked ' + new Date(a.lastCheckedAt).toLocaleTimeString() : ''}
                </T>
              </View>
              <T style={{ color: fired ? C.yellow : C.green, fontWeight: '800', fontSize: 12 }}>{fired ? 'FIRED' : 'ARMED'}</T>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {fired ? <Btn title="Re-arm" kind="ghost" style={{ flex: 1 }} onPress={() => rearm(a.id)} /> : null}
              <Btn title="Delete" kind="ghost" style={{ flex: 1 }} onPress={() => remove(a.id)} />
            </View>
          </Card>
        )
      })}
      <Attribution />
    </ScrollView>
  )
}
