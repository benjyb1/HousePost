// Text layout for the card designs.
//
// SVG doesn't wrap text, and the card is rasterised to a print file, so every
// line is placed here by hand. Widths come from the real glyph advances of the
// two card fonts (metrics-data.ts), so a line that measures as fitting really
// does fit when the browser draws it. Long text first shrinks, within limits,
// and only then gets cut short with an ellipsis.

import { METRIC_CHARS, METRIC_WIDTHS } from './metrics-data'
import { CARD_SANS, CARD_SERIF } from './fonts'

export type Face = 'sans400' | 'sans500' | 'sans600' | 'sans700' | 'serif400'

const INDEX: Record<string, number> = {}
for (let i = 0; i < METRIC_CHARS.length; i++) INDEX[METRIC_CHARS[i]] = i

// Ascent and descent as a share of the font size, measured from the files.
// Used to place each baseline where a browser would put it in a CSS line box.
const ASCENT = { sans: 1.0, serif: 0.99 }
const DESCENT = { sans: 0.303, serif: 0.31 }

const family = (face: Face) => (face === 'serif400' ? 'serif' : 'sans')
const weight = (face: Face) => (face === 'serif400' ? 400 : Number(face.slice(4)))

/** Width of `text` in px at `size`, with letter-spacing `ls` in em. */
export function measure(text: string, face: Face, size: number, ls = 0): number {
  const table = METRIC_WIDTHS[face]
  const fallback = table[INDEX['o']]
  let units = 0
  let n = 0
  for (const ch of text) {
    const i = INDEX[ch]
    units += i === undefined ? fallback : table[i]
    n++
  }
  // Negative tracking is not counted: a browser that ignores letter-spacing
  // on SVG text would otherwise draw the line wider than measured.
  const track = Math.max(0, ls) * Math.max(0, n - 1)
  return (units / 1000 + track) * size
}

/** Greedy word wrap. A word wider than the box is split across lines. */
export function wrap(text: string, face: Face, size: number, maxW: number, ls = 0): string[] {
  const lines: string[] = []
  for (const para of String(text ?? '').split(/\n/)) {
    const words = para.trim().split(/\s+/).filter(Boolean)
    let line = ''
    for (const word of words) {
      const next = line ? `${line} ${word}` : word
      if (measure(next, face, size, ls) <= maxW) {
        line = next
        continue
      }
      if (line) lines.push(line)
      if (measure(word, face, size, ls) <= maxW) {
        line = word
        continue
      }
      // Break an over-long word (a long web address, say) by characters.
      let part = ''
      for (const ch of word) {
        if (part && measure(part + ch, face, size, ls) > maxW) {
          lines.push(part)
          part = ch
        } else part += ch
      }
      line = part
    }
    if (line) lines.push(line)
  }
  return lines
}

export interface TextSpec {
  /** Field name, so a click on the card in the editor focuses the right box. */
  field?: string
  text: string
  /** Shown in the editor when the field is empty; never printed. */
  placeholder?: string
  /** Left edge, or right edge when `anchor` is 'end'. */
  x: number
  /** Top of the first line box. */
  top: number
  w: number
  face: Face
  size: number
  /** Line height as a multiple of the size. */
  lh: number
  /** Letter-spacing in em. */
  ls?: number
  fill: string
  anchor?: 'start' | 'end'
  upper?: boolean
  maxLines?: number
  /** Most the block may be shrunk, as a share of `size`. */
  minScale?: number
  /** Tallest the block may be, in px. */
  maxH?: number
  /** Even out line lengths (headlines), so no word sits alone on the last line. */
  balance?: boolean
}

export interface LaidOut {
  lines: string[]
  size: number
  height: number
  /** True when the text is a placeholder (editor only). */
  ghost: boolean
}

/** Fit a block: the largest size (down to minScale) whose lines fit every limit. */
export function layout(s: TextSpec, edit: boolean): LaidOut | null {
  const real = String(s.text ?? '').trim()
  const ghost = !real
  if (ghost && !(edit && s.placeholder)) return null
  const raw = ghost ? (s.placeholder as string) : real
  const text = s.upper ? raw.toUpperCase() : raw
  const ls = s.ls ?? 0
  const maxLines = s.maxLines ?? 6
  const minScale = s.minScale ?? 1
  const maxH = s.maxH ?? Infinity
  let size = s.size
  let lines = wrap(text, s.face, size, s.w, ls)
  const fits = (l: string[], sz: number) => l.length <= maxLines && l.length * sz * s.lh <= maxH + 0.5
  for (let k = 1; !fits(lines, size) && k * 0.025 <= 1 - minScale + 1e-9; k++) {
    size = s.size * (1 - k * 0.025)
    lines = wrap(text, s.face, size, s.w, ls)
  }
  if (s.balance && lines.length > 1 && fits(lines, size)) {
    // Narrow the box as far as it goes without adding a line, and never
    // narrower than the longest word, which would split it.
    const longest = Math.max(...text.split(/\s+/).filter(Boolean).map((word) => measure(word, s.face, size, ls)))
    let lo = Math.max(s.w * 0.4, Math.min(longest, s.w))
    let hi = s.w
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2
      if (wrap(text, s.face, size, mid, ls).length > lines.length) lo = mid
      else hi = mid
    }
    lines = wrap(text, s.face, size, hi, ls)
  }
  if (!fits(lines, size)) {
    const keep = Math.max(1, Math.min(maxLines, Math.floor((maxH + 0.5) / (size * s.lh))))
    if (lines.length > keep) {
      lines = lines.slice(0, keep)
      let last = lines[keep - 1]
      while (last.length > 1 && measure(last + '…', s.face, size, ls) > s.w) last = last.slice(0, -1)
      lines[keep - 1] = last.replace(/[\s.,;:!?-]+$/, '') + '…'
    }
  }
  return { lines, size, height: lines.length * size * s.lh, ghost }
}

export function esc(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Draw a laid-out block. Returns '' for an empty field outside the editor. */
export function drawText(s: TextSpec, l: LaidOut | null, top: number, edit: boolean): string {
  if (!l) return ''
  const fam = family(s.face)
  const lineH = l.size * s.lh
  const lead = (lineH - (ASCENT[fam] + DESCENT[fam]) * l.size) / 2
  const anchor = s.anchor === 'end' ? 'end' : 'start'
  const ls = s.ls ? ` letter-spacing="${(s.ls * l.size).toFixed(2)}"` : ''
  const attrs = `font-family="${fam === 'serif' ? CARD_SERIF : CARD_SANS}" font-weight="${weight(s.face)}" font-size="${l.size.toFixed(2)}"${ls} fill="${s.fill}" text-anchor="${anchor}"`
  const rows = l.lines
    .map((line, i) => {
      const y = top + i * lineH + lead + ASCENT[fam] * l.size
      return `<text x="${s.x.toFixed(1)}" y="${y.toFixed(1)}" ${attrs}>${esc(line)}</text>`
    })
    .join('')
  if (!edit || !s.field) return rows
  const left = anchor === 'end' ? s.x - s.w : s.x
  const op = l.ghost ? ' opacity="0.45"' : ''
  return `<g data-f="${s.field}" color="${s.fill}"${op}><rect class="hit" x="${(left - 10).toFixed(1)}" y="${(top - 6).toFixed(1)}" width="${(s.w + 20).toFixed(1)}" height="${(l.height + 12).toFixed(1)}" rx="8" fill="#000" fill-opacity="0"/>${rows}</g>`
}

/** Lay out and draw in one go, from the top. Returns the svg and the height used. */
export function block(s: TextSpec, edit: boolean): { svg: string; h: number } {
  const l = layout(s, edit)
  return { svg: drawText(s, l, s.top, edit), h: l ? l.height : 0 }
}

/** Lay out and draw a block whose bottom edge sits at `s.top`. */
export function blockUp(s: TextSpec, edit: boolean): { svg: string; h: number } {
  const l = layout(s, edit)
  if (!l) return { svg: '', h: 0 }
  return { svg: drawText(s, l, s.top - l.height, edit), h: l.height }
}
