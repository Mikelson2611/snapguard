import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import * as BackgroundTask from 'expo-background-task'
import { Platform } from 'react-native'
import { api } from './api'
import { fmtUsd } from './format'

export type AlertKind = 'above' | 'below' | 'liqBelow'
export type PriceAlert = {
  id: string
  mint: string
  symbol: string
  image: string | null
  kind: AlertKind
  target: number
  createdAt: number
  triggeredAt?: number
  lastValue?: number | null
  lastCheckedAt?: number
}

const KEY = 'snapguard:alerts'
export const ALERT_TASK = 'snapguard-alert-check'

export const kindLabel: Record<AlertKind, string> = {
  above: 'Price above',
  below: 'Price below',
  liqBelow: 'Liquidity below (rug alert)',
}

Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) as any,
})

export async function ensureNotificationSetup(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alerts', {
      name: 'Price & rug alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#22c55e',
    })
  }
  const cur = await Notifications.getPermissionsAsync()
  if (cur.granted) return true
  const req = await Notifications.requestPermissionsAsync()
  return req.granted
}

export async function loadAlerts(): Promise<PriceAlert[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]')
  } catch {
    return []
  }
}

export async function saveAlerts(list: PriceAlert[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list))
}

/** Fetch live CoinGecko prices for all armed alerts and fire a local notification for each one that crossed. */
export async function checkAlerts(): Promise<{ checked: number; fired: number }> {
  const list = await loadAlerts()
  const armed = list.filter((a) => !a.triggeredAt)
  if (!armed.length) return { checked: 0, fired: 0 }
  const prices = await api.prices([...new Set(armed.map((a) => a.mint))])
  let fired = 0
  const now = Date.now()
  for (const a of armed) {
    const p = prices[a.mint]
    const value = a.kind === 'liqBelow' ? p?.liquidityUsd : p?.priceUsd
    a.lastValue = value ?? null
    a.lastCheckedAt = now
    if (value === null || value === undefined) continue
    const hit = a.kind === 'above' ? value >= a.target : value <= a.target
    if (!hit) continue
    a.triggeredAt = now
    fired++
    const title =
      a.kind === 'liqBelow'
        ? '⚠️ ' + a.symbol + ' liquidity dropped to ' + fmtUsd(value)
        : (a.kind === 'above' ? '🚀 ' : '🔻 ') + a.symbol + ' is ' + (a.kind === 'above' ? 'above ' : 'below ') + fmtUsd(a.target)
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body: 'Now ' + (a.kind === 'liqBelow' ? 'liquidity ' : 'price ') + fmtUsd(value) + '. Tap to re-check risk and trade. Data: CoinGecko',
        data: { mint: a.mint },
      },
      trigger: Platform.OS === 'android' ? ({ channelId: 'alerts' } as any) : null,
    })
  }
  await saveAlerts(list)
  return { checked: armed.length, fired }
}

TaskManager.defineTask(ALERT_TASK, async () => {
  try {
    await checkAlerts()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function registerBackgroundAlerts() {
  try {
    const status = await BackgroundTask.getStatusAsync()
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return false
    if (!(await TaskManager.isTaskRegisteredAsync(ALERT_TASK))) {
      await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 })
    }
    return true
  } catch {
    return false
  }
}
