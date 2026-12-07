// The "Text colour" control for the SVG templates.
//
// Each template was drawn with its own text colours: a main one (the business
// name, the headline) and softer ones for taglines and contact lines. Text that
// sits on the accent colour follows the accent instead. Rather than rework all
// sixteen templates by hand, this recolours a finished card:
//
//   1. Find which text colours are the template's own. The card is drawn again
//      with a very dark and a very light stand-in accent; any text colour that
//      changes with the accent belongs to the accent and is left alone.
//   2. Of the template's own colours, the strongest is its main text colour.
//      Main text takes the chosen colour. Softer text (on the same side, dark
//      or light) takes it too, a little see-through, so the card keeps its
//      hierarchy. Text of the opposite kind (light text on a dark panel in a
//      light card) is left as it was.
//
// With no text colour chosen the card is drawn exactly as before, so every
// saved design looks the same as it did. The opt-out line on the back is never
// touched.
import type { TemplateValues } from './types'
import { normaliseHex } from './helpers'

type Render = (v: TemplateValues) => string

const TEXT_TAG = /<text\b[^>]*>/g
const FILL = /\bfill="(#[0-9a-fA-F]{6})"/

function lum(hex: string) {
  const h = normaliseHex(hex).slice(1)
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/** The fill of every <text> in the card, in order ('' when it has none we can read). */
function textFills(svg: string): string[] {
  return (svg.match(TEXT_TAG) ?? []).map((tag) => (/\bid="opt-out"/.test(tag) ? '' : (tag.match(FILL)?.[1] ?? '').toLowerCase()))
}

/** The template's own text colours (not tied to the accent), by position, plus the main one. */
function ownColours(render: Render, v: TemplateValues) {
  const real = textFills(render(v))
  const dark = textFills(render({ ...v, accent: '#050505' }))
  const light = textFills(render({ ...v, accent: '#fafafa' }))
  const own = real.map((f, i) => (f && f === dark[i] && f === light[i] ? f : ''))
  // The strongest colour: furthest from mid-grey (darkest on a light card).
  let main = ''
  for (const f of own) if (f && (!main || Math.abs(lum(f) - 0.5) > Math.abs(lum(main) - 0.5))) main = f
  return { own, main }
}

/** The template's main text colour, shown in the picker before one is chosen. */
export function mainTextColour(render: Render, v: TemplateValues): string {
  return ownColours(render, v).main || '#0f172a'
}

/** Wrap a template's render so it honours `values.ink`. */
export function withInk(render: Render): Render {
  return (v) => {
    const out = render(v)
    if (!v.ink) return out
    const ink = normaliseHex(v.ink)
    const { own, main } = ownColours(render, v)
    if (!main) return out
    const mainLum = lum(main)
    let i = 0
    return out.replace(TEXT_TAG, (tag) => {
      const f = own[i++]
      if (!f) return tag
      const gap = Math.abs(lum(f) - mainLum)
      if (gap >= 0.45) return tag // the opposite kind of text: leave it
      const opacity = f === main ? 1 : Math.max(0.6, Math.min(1, 1 - gap * 1.4))
      const recoloured = tag.replace(FILL, `fill="${ink}"`)
      if (opacity >= 0.99) return recoloured
      return recoloured.replace(/\s*\/?>$/, (end) => ` fill-opacity="${opacity.toFixed(2)}"${end.trim() === '/>' ? '/>' : '>'}`)
    })
  }
}
