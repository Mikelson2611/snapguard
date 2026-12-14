import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { Btn, T } from '@/components/ui'
import { C } from '@/constants/theme'
import { extractMint } from '@/lib/parse'

export default function ScanScreen() {
  const [perm, requestPerm] = useCameraPermissions()
  const [hint, setHint] = useState('Point at a token QR code')
  const locked = useRef(false)

  if (!perm) return <View style={{ flex: 1, backgroundColor: C.bg }} />
  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24, gap: 14 }}>
        <T style={{ fontSize: 18, fontWeight: '800' }}>Camera access needed</T>
        <T muted>SnapGuard reads token QR codes (addresses, pump.fun, Jupiter, DexScreener, Solana Pay) with your camera.</T>
        <Btn title="Allow camera" onPress={requestPerm} />
      </View>
    )
  }
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (locked.current) return
          const mint = extractMint(data)
          if (!mint) {
            setHint('That QR has no Solana address. Try another.')
            return
          }
          locked.current = true
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          router.replace({ pathname: '/token/[mint]', params: { mint } })
        }}
      />
      <View style={styles.frame} pointerEvents="none" />
      <View style={styles.hint}>
        <T style={{ fontWeight: '700' }}>{hint}</T>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
    top: '28%',
    left: '15%',
    width: '70%',
    aspectRatio: 1,
    borderColor: C.green,
    borderWidth: 3,
    borderRadius: 24,
  },
  hint: {
    position: 'absolute',
    bottom: 60,
    alignSelf: 'center',
    backgroundColor: '#09090bcc',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
})
