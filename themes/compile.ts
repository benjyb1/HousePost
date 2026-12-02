import { paper } from './paper'
import { COLOUR_TOKENS, type ColourToken, type Theme } from './types'

/**
 * Turns a theme into the CSS that switches it on. Used by the live site
 * (app/layout.tsx, when LIVE_THEME isn't Paper) and by the Design panel on
 * preview links.
 */

/** Changes someone made in the Design panel, on top of a theme. Small enough for a link. */
export type Look = {
  from: string
  colours?: Partial<Record<ColourToken, string>>
  fonts?: Theme['fonts']
  shape?: Theme['shape']
}

const COLOUR_RE = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch)\([0-9a-z .,%/-]*\))$/i
const FONT_RE = /^([A-Za-z0-9][A-Za-z0-9 ]{0,40}|var\(--[a-z0-9-]{1,40}\))$/
const TINT_RE = /^\d{1,3} \d{1,3} \d{1,3}$/

export const isColour = (v: unknown): v is string => typeof v === 'string' && COLOUR_RE.test(v.trim())
export const isFont = (v: unknown): v is string => typeof v === 'string' && FONT_RE.test(v.trim())
const clamp = (n: unknown, lo: number, hi: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined

/** Paper underneath, then the theme, then any panel changes. Bad values are dropped. */
export function resolveTheme(base: Theme, look?: Look): Theme {
  const colours: Partial<Record<ColourToken, string>> = {}
  for (const k of COLOUR_TOKENS) {
    const v = [look?.colours?.[k], base.colours[k], paper.colours[k]].find(isColour)
    if (v) colours[k] = v.trim()
  }
  const body = [look?.fonts?.body, base.fonts?.body, paper.fonts?.body].find(isFont)
  const headings = [look?.fonts?.headings, base.fonts?.headings, look?.fonts?.body, base.fonts?.body, body].find(isFont)
  return {
    ...base,
    colours,
    fonts: { body, headings },
    shape: {
      corners: clamp(look?.shape?.corners ?? base.shape?.corners ?? 1, 0, 4),
      headingWeight: clamp(look?.shape?.headingWeight ?? base.shape?.headingWeight ?? 600, 100, 900),
    },
    tints: {
      shadow: [base.tints?.shadow, paper.tints?.shadow].find((t) => t && TINT_RE.test(t)),
      scrim: [base.tints?.scrim, paper.tints?.scrim].find((t) => t && TINT_RE.test(t)),
    },
  }
}

/** The CSS font stack for a theme font value. Hanken Grotesk is self-hosted already. */
export function fontStack(font: string): string {
  if (font.startsWith('var(')) return `${font}, var(--font-hanken)`
  if (font === 'Hanken Grotesk') return 'var(--font-hanken)'
  return `"${font}", var(--font-hanken)`
}

/** Google Fonts stylesheet for a family, or null if it needs no download. */
export function googleFontUrl(font: string, weights = true): string | null {
  if (!font || font.startsWith('var(') || font === 'Hanken Grotesk') return null
  const family = encodeURIComponent(font).replace(/%20/g, '+')
  return `https://fonts.googleapis.com/css2?family=${family}${weights ? ':wght@400;500;600;700' : ''}&display=swap`
}

export function themeFonts(t: Theme): string[] {
  return [...new Set([t.fonts?.body, t.fonts?.headings].filter(isFont))]
}

/** The CSS that switches a resolved theme on. `html:root` beats the defaults in globals.css. */
export function themeCss(t: Theme): string {
  const lines: string[] = []
  for (const k of COLOUR_TOKENS) {
    const v = t.colours[k]
    if (v) lines.push(`--color-${k}: ${v};`)
  }
  if (t.fonts?.body) lines.push(`--font-body: ${fontStack(t.fonts.body)};`)
  if (t.fonts?.headings) lines.push(`--font-display: ${fontStack(t.fonts.headings)};`)
  if (t.shape?.corners != null) lines.push(`--round: ${t.shape.corners};`)
  if (t.shape?.headingWeight != null) lines.push(`--heading-weight: ${t.shape.headingWeight};`)
  if (t.tints?.shadow) lines.push(`--shadow-rgb: ${t.tints.shadow};`)
  if (t.tints?.scrim) lines.push(`--scrim-rgb: ${t.tints.scrim};`)
  lines.push(`color-scheme: ${t.dark ? 'dark' : 'light'};`)
  return `html:root {\n  ${lines.join('\n  ')}\n}\n${t.css ?? ''}`
}

/** Only the parts of a look that differ from its base theme, so links stay short. */
export function diffLook(base: Theme, current: Theme): Look {
  const from = resolveTheme(base)
  const look: Look = { from: base.id }
  for (const k of COLOUR_TOKENS) {
    if (current.colours[k] && current.colours[k] !== from.colours[k]) (look.colours ??= {})[k] = current.colours[k]
  }
  if (current.fonts?.body !== from.fonts?.body) (look.fonts ??= {}).body = current.fonts?.body
  if (current.fonts?.headings !== from.fonts?.headings) (look.fonts ??= {}).headings = current.fonts?.headings
  if (current.shape?.corners !== from.shape?.corners) (look.shape ??= {}).corners = current.shape?.corners
  if (current.shape?.headingWeight !== from.shape?.headingWeight) (look.shape ??= {}).headingWeight = current.shape?.headingWeight
  return look
}

export function isPlain(look: Look) {
  return !look.colours && !look.fonts && !look.shape
}

export function encodeLook(look: Look): string {
  if (isPlain(look)) return look.from
  const json = JSON.stringify(look)
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Reads a ?look= value: a theme id ("night") or an encoded look. Null if it can't be read. */
export function decodeLook(value: string, knownIds: string[]): Look | null {
  if (knownIds.includes(value)) return { from: value }
  try {
    const json = atob(value.replace(/-/g, '+').replace(/_/g, '/'))
    const look = JSON.parse(json) as Look
    if (!look || typeof look.from !== 'string' || !knownIds.includes(look.from)) return null
    return look
  } catch {
    return null
  }
}
