import AsyncStorage from '@react-native-async-storage/async-storage'
import type { TokenScan } from './api'

export type RecentScan = { mint: string; symbol: string; name: string; image: string | null; level: string; score: number; ts: number }
const KEY = 'snapguard:recent'

export async function loadRecent(): Promise<RecentScan[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]')
  } catch {
    return []
  }
}

export async function pushRecent(t: TokenScan) {
  const list = (await loadRecent()).filter((r) => r.mint !== t.address)
  list.unshift({ mint: t.address, symbol: t.symbol, name: t.name, image: t.image, level: t.risk.level, score: t.risk.score, ts: Date.now() })
  await AsyncStorage.setItem(KEY, JSON.stringify(list.slice(0, 25)))
}
