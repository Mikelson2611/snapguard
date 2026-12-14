import { Stack, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import * as Notifications from 'expo-notifications'
import 'react-native-reanimated'
import '@/lib/alerts'
import { AppProviders } from '@/components/app-providers'
import { C } from '@/constants/theme'

function useNotificationTaps() {
  useEffect(() => {
    const open = (n: Notifications.Notification | undefined) => {
      const mint = n?.request.content.data?.mint
      if (typeof mint === 'string') router.push({ pathname: '/token/[mint]', params: { mint } })
    }
    const last = Notifications.getLastNotificationResponse()
    if (last) open(last.notification)
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification))
    return () => sub.remove()
  }, [])
}

export default function RootLayout() {
  useNotificationTaps()
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.text,
          contentStyle: { backgroundColor: C.bg },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="token/[mint]" options={{ title: 'Risk check' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan token QR', headerTransparent: true }} />
      </Stack>
      <StatusBar style="light" />
    </AppProviders>
  )
}
