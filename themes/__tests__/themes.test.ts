import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LIVE_THEME, THEMES, getTheme } from '@/themes'
import { paper } from '@/themes/paper'
import { COLOUR_TOKENS } from '@/themes/types'
import { decodeLook, encodeLook, isColour, resolveTheme, themeCss } from '@/themes/compile'

const globals = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8')

describe('themes', () => {
  it('Paper matches the defaults in app/globals.css', () => {
    for (const k of COLOUR_TOKENS) {
      const m = globals.match(new RegExp(`--color-${k}:\\s*([^;]+);`))
      expect(m, `--color-${k} is missing from globals.css`).toBeTruthy()
      expect(m![1].trim().toLowerCase(), `--color-${k}`).toBe(paper.colours[k])
    }
  })

  it('every theme has a unique id and valid colours', () => {
    const ids = THEMES.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const t of THEMES) {
      for (const [k, v] of Object.entries(t.colours)) {
        expect(COLOUR_TOKENS, `${t.id}: unknown token ${k}`).toContain(k)
        expect(isColour(v), `${t.id}: ${k} = ${v}`).toBe(true)
      }
    }
  })

  it('the live theme exists', () => {
    expect(getTheme(LIVE_THEME)).toBeTruthy()
  })

  it('a shared look survives the link round trip', () => {
    const look = { from: 'night', colours: { orange: '#00aa55' }, fonts: { headings: 'Fraunces' }, shape: { corners: 0 } }
    const back = decodeLook(encodeLook(look), THEMES.map((t) => t.id))
    expect(back).toEqual(look)
    expect(decodeLook('night', ['night'])).toEqual({ from: 'night' })
    expect(decodeLook('nonsense!', ['night'])).toBeNull()
  })

  it('drops values that could break out of the style block', () => {
    const t = resolveTheme(paper, { from: 'paper', colours: { ink: 'red;}</style><script>' }, fonts: { body: 'x}' } })
    expect(t.colours.ink).toBe(paper.colours.ink)
    expect(t.fonts?.body).toBe('Hanken Grotesk')
    expect(themeCss(t)).not.toContain('<')
  })
})
