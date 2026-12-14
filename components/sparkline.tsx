import { View } from 'react-native'
import { C } from '@/constants/theme'

/** Simple bar sparkline of hourly closes (no extra native deps). */
export function Sparkline({ values, height = 64 }: { values: number[]; height?: number }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const up = values[values.length - 1] >= values[0]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 1 }}>
      {values.map((v, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: Math.max(2, ((v - min) / (max - min || 1)) * height),
            backgroundColor: up ? C.green : C.red,
            opacity: 0.35 + (0.65 * i) / values.length,
            borderRadius: 1,
          }}
        />
      ))}
    </View>
  )
}
