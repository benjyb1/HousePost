import { describe, expect, it } from 'vitest'
import { buildCardSidecar, parseCardSidecar } from '../cards/sidecar'
import { parseSidecar } from '../template-sidecar'
import { CARD_DESIGNS, defaultValues, isCardDesign } from '../cards/designs'
import { SVG_TEMPLATES } from '../svg-templates'

const design = CARD_DESIGNS[0]
const values = { ...defaultValues(design, { biz: 'Ashdown Builders', name: 'Tom Ashdown', phone: '01632 960 418' }), palette: 2 as const }
const assets = { logo: { url: 'https://example.supabase.co/x/logo.png', w: 400, h: 120 }, photo: null }

describe('card sidecar', () => {
  it('round-trips through JSON', () => {
    const json = JSON.stringify(buildCardSidecar({ templateId: design.id, values, assets }))
    const back = parseCardSidecar(json)
    expect(back?.templateId).toBe(design.id)
    expect(back?.values).toEqual(values)
    expect(back?.assets).toEqual(assets)
  })

  it('still reads as a valid older sidecar, with no logos', () => {
    const json = JSON.stringify(buildCardSidecar({ templateId: design.id, values, assets }))
    const older = parseSidecar(json)
    expect(older?.templateId).toBe(design.id)
    expect(older?.logos).toEqual({ front: null, back: null })
  })

  it('keeps a custom colour and drops a bad one', () => {
    const custom = parseCardSidecar({ version: 1, templateId: design.id, values: { ...values, palette: 'custom', custom: '#3D5245' } })
    expect(custom?.values.palette).toBe('custom')
    expect(custom?.values.custom).toBe('#3d5245')
    const bad = parseCardSidecar({ version: 1, templateId: design.id, values: { ...values, palette: 'custom', custom: 'red' } })
    expect(bad?.values.palette).toBe(0)
  })

  it('fills missing words, trims long ones and resets an unknown palette', () => {
    const out = parseCardSidecar({ version: 1, templateId: design.id, values: { head: 'x'.repeat(80), palette: 99 } })
    expect(out?.values.head).toHaveLength(50)
    expect(out?.values.msg).toBe('')
    expect(out?.values.palette).toBe(0)
  })

  it('refuses an older template, a wrong version and junk', () => {
    expect(parseCardSidecar({ version: 1, templateId: 'bold', values })).toBeNull()
    expect(parseCardSidecar({ version: 2, templateId: design.id, values })).toBeNull()
    expect(parseCardSidecar('{nope')).toBeNull()
    expect(parseCardSidecar({ version: 1, templateId: design.id, values, assets: { logo: { url: 'javascript:alert(1)', w: 1, h: 1 } } })?.assets.logo).toBeNull()
  })

  it('never mistakes an older template id for a card design', () => {
    for (const t of SVG_TEMPLATES) expect(isCardDesign(t.id)).toBe(false)
  })
})
