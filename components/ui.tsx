import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native'
import { Image } from 'expo-image'
import { PropsWithChildren } from 'react'
import { C, levelColor } from '@/constants/theme'

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[s.card, style]}>{children}</View>
}

export function H({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  return <Text style={[s.h, style]}>{children}</Text>
}

export function T({ children, style, muted }: PropsWithChildren<{ style?: TextStyle | TextStyle[]; muted?: boolean }>) {
  return <Text style={[s.t, muted ? { color: C.muted } : null, style as TextStyle]}>{children}</Text>
}

export function Btn({
  title,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
}: {
  title: string
  onPress: () => void
  kind?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
  loading?: boolean
  style?: ViewStyle
}) {
  const bg = kind === 'primary' ? C.green : kind === 'danger' ? C.red : 'transparent'
  const fg = kind === 'ghost' ? C.text : '#04130a'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, borderColor: kind === 'ghost' ? C.border : bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  )
}

export function RiskBadge({ level, score, big }: { level: string; score?: number; big?: boolean }) {
  const c = levelColor(level)
  return (
    <View style={[s.badge, { borderColor: c, backgroundColor: c + '22' }, big && { paddingHorizontal: 14, paddingVertical: 6 }]}>
      <Text style={{ color: c, fontWeight: '800', fontSize: big ? 16 : 11 }}>
        {level} RISK{score !== undefined ? ' · ' + score : ''}
      </Text>
    </View>
  )
}

export function TokenIcon({ uri, size = 36 }: { uri?: string | null; size?: number }) {
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.border }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.border }} />
  )
}

/** CoinGecko attribution, shown wherever CoinGecko data is displayed. */
export function Attribution() {
  return (
    <Pressable onPress={() => Linking.openURL('https://www.coingecko.com/en/api')} style={s.attr}>
      <Text style={{ color: C.dim, fontSize: 11 }}>
        Data provided by <Text style={{ color: '#8dc63f', fontWeight: '700' }}>CoinGecko</Text>
      </Text>
    </Pressable>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
      <ActivityIndicator color={C.green} />
      {label ? <T muted>{label}</T> : null}
    </View>
  )
}

export function ErrorText({ error }: { error: unknown }) {
  return <T style={{ color: C.red }}>{error instanceof Error ? error.message : String(error)}</T>
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  h: { color: C.text, fontSize: 18, fontWeight: '800' },
  t: { color: C.text, fontSize: 14 },
  btn: { borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontWeight: '800', fontSize: 15 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  attr: { alignItems: 'center', paddingVertical: 10 },
  input: {
    backgroundColor: C.card2,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 12,
    color: C.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
})
