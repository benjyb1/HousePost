import { describe, expect, it } from 'vitest'
import { layout, measure, type Face } from '../cards/text'
import { CARD_DESIGNS } from '../cards/designs'

const heads = [...CARD_DESIGNS.flatMap((d) => [d.head, d.bhead]), 'Welcome home.', 'Hello from just down the road.', 'New kitchen? Old bathroom? We can help.']

describe('card text layout', () => {
  it('balancing a headline never splits a word that fits the box', () => {
    for (const face of ['serif400', 'sans700'] as Face[]) {
      for (const size of [90, 120, 171]) {
        for (const w of [500, 640, 782, 900]) {
          for (const text of heads) {
            const l = layout({ text, x: 0, top: 0, w, face, size, lh: 1, fill: '#000', maxLines: 3, minScale: 0.55, balance: true }, false)
            if (!l) continue
            const words = text.split(/\s+/)
            const fitsWhole = words.every((word) => measure(word, face, l.size) <= w)
            if (fitsWhole && !l.lines.some((line) => line.endsWith('…'))) {
              expect(l.lines.join(' ')).toBe(text)
            }
          }
        }
      }
    }
  })
})
