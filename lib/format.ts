export function fmtUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !isFinite(n)) return '—'
  if (n === 0) return '$0'
  const a = Math.abs(n)
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M'
  if (a >= 1e4) return '$' + (n / 1e3).toFixed(1) + 'K'
  if (a >= 1) return '$' + n.toFixed(2)
  if (a >= 0.01) return '$' + n.toFixed(4)
  return '$' + n.toPrecision(4)
}

export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined || !isFinite(n)) return '—'
  return (n >= 0 ? '+' : '') + n.toFixed(2) + '%'
}

export function fmtAge(iso: string | null | undefined): string {
  if (!iso) return '—'
  const h = (Date.now() - new Date(iso).getTime()) / 36e5
  if (h < 1) return Math.round(h * 60) + 'm'
  if (h < 48) return h.toFixed(0) + 'h'
  return Math.floor(h / 24) + 'd'
}

export function short(a: string, n = 4) {
  return a.length > n * 2 + 3 ? a.slice(0, n) + '…' + a.slice(-n) : a
}

export function toBase64(bytes: Uint8Array) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

export function fromBase64(b64: string) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}
