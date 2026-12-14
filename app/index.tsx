import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { ScanTab } from '@/components/tabs/scan-tab'
import { TrendingTab } from '@/components/tabs/trending-tab'
import { AlertsTab } from '@/components/tabs/alerts-tab'
import { WalletTab } from '@/components/tabs/wallet-tab'

const TABS = [
  { key: 'scan', label: 'Scan', icon: '◎' },
  { key: 'trending', label: 'Trending', icon: '🔥' },
  { key: 'alerts', label: 'Alerts', icon: '🔔' },
  { key: 'wallet', label: 'Wallet', icon: '👛' },
] as const
type Tab = (typeof TABS)[number]['key']

export default function Home() {
  const [tab, setTab] = useState<Tab>('scan')
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1 }}>
        {tab === 'scan' && <ScanTab />}
        {tab === 'trending' && <TrendingTab />}
        {tab === 'alerts' && <AlertsTab />}
        {tab === 'wallet' && <WalletTab />}
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg }}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}>
            <Text style={{ fontSize: 18, opacity: tab === t.key ? 1 : 0.5 }}>{t.icon}</Text>
            <Text style={{ color: tab === t.key ? C.green : C.dim, fontSize: 11, fontWeight: '700' }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  )
}
