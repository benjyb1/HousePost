import { describe, expect, it } from 'vitest'
import { SVG_TEMPLATES } from '../svg-templates'
import { SVG_TEMPLATE_NAMES } from '../svg-templates/names'

describe('older template names', () => {
  it('names every template, and nothing else', () => {
    expect(SVG_TEMPLATE_NAMES).toEqual(Object.fromEntries(SVG_TEMPLATES.map((t) => [t.id, t.name])))
  })
})
