// Colour helpers for the card designs. Pure, so they run in tests and in the
// browser alike.

export function isHex(s: unknown): s is string {
  return typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s)
}

function rgb(hex: string): [number, number, number] {
  let h = String(hex ?? '').replace('#', '')
  if (h.length === 3) h = [...h].map((c) => c + c).join('')
  const n = parseInt(h, 16) || 0
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function hex(c: number[]): string {
  return '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')
}

/** Blend `a` towards `b` by `t` (0 to 1). */
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a)
  const B = rgb(b)
  return hex(A.map((x, i) => x + (B[i] - x) * t))
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function lum(h: string): number {
  const c = rgb(h).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

/** Dark or light text, whichever reads better on `h`. */
export function readable(h: string): string {
  const L = lum(h)
  return (L + 0.05) / 0.066 >= 0.93 / (L + 0.05) ? '#1c2420' : '#f6f2ea'
}

/** WCAG contrast ratio between two colours. */
export function contrast(a: string, b: string): number {
  const A = lum(a)
  const B = lum(b)
  return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05)
}
