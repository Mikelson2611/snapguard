import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { checkAlerts, ensureNotificationSetup, loadAlerts, PriceAlert, registerBackgroundAlerts, saveAlerts } from '@/lib/alerts'

type Ctx = {
  alerts: PriceAlert[]
  add: (a: Omit<PriceAlert, 'id' | 'createdAt'>) => Promise<boolean>
  remove: (id: string) => Promise<void>
  rearm: (id: string) => Promise<void>
  checkNow: () => Promise<{ checked: number; fired: number }>
  lastRun: number | null
}
const AlertsContext = createContext<Ctx>({} as Ctx)
export const useAlerts = () => useContext(AlertsContext)

export function AlertsProvider({ children }: PropsWithChildren) {
  const [alerts, setAlerts] = useState<PriceAlert[]>([])
  const [lastRun, setLastRun] = useState<number | null>(null)
  const reload = useCallback(async () => setAlerts(await loadAlerts()), [])

  const checkNow = useCallback(async () => {
    const r = await checkAlerts()
    setLastRun(Date.now())
    await reload()
    return r
  }, [reload])

  useEffect(() => {
    void reload()
    void registerBackgroundAlerts()
    // While the app is open, check every 60s. In the background Android runs the task (~15 min minimum).
    const tick = () => {
      if (AppState.currentState === 'active') checkNow().catch(() => {})
    }
    tick()
    const id = setInterval(tick, 60_000)
    const sub = AppState.addEventListener('change', (st) => st === 'active' && tick())
    return () => {
      clearInterval(id)
      sub.remove()
    }
  }, [reload, checkNow])

  const add: Ctx['add'] = async (a) => {
    const granted = await ensureNotificationSetup()
    const list = await loadAlerts()
    list.unshift({ ...a, id: String(Date.now()) + Math.random().toString(36).slice(2, 6), createdAt: Date.now() })
    await saveAlerts(list)
    await registerBackgroundAlerts()
    await checkNow().catch(() => {})
    return granted
  }
  const remove = async (id: string) => {
    await saveAlerts((await loadAlerts()).filter((a) => a.id !== id))
    await reload()
  }
  const rearm = async (id: string) => {
    await saveAlerts((await loadAlerts()).map((a) => (a.id === id ? { ...a, triggeredAt: undefined } : a)))
    await reload()
  }
  return <AlertsContext.Provider value={{ alerts, add, remove, rearm, checkNow, lastRun }}>{children}</AlertsContext.Provider>
}
