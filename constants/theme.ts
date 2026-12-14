export const C = {
  bg: '#09090b',
  card: '#18181b',
  card2: '#111113',
  border: '#27272a',
  text: '#fafafa',
  muted: '#a1a1aa',
  dim: '#71717a',
  green: '#22c55e',
  yellow: '#eab308',
  red: '#ef4444',
  accent: '#a78bfa',
}

export const levelColor = (level: string) =>
  level === 'HIGH' || level === 'bad' ? C.red : level === 'MEDIUM' || level === 'warn' ? C.yellow : C.green
