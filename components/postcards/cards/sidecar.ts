// Save and reopen for the card designs.
//
// Like the older templates (see ../template-sidecar.ts), a saved card keeps an
// editable copy beside its print files: which design, the words, the colour,
// and where its logo and photo live. It is stored at the same path,
// `${userId}/design-editor/${designId}.json`, and keeps the same v1 shape, so
// anything that reads the older sidecars still finds what it expects. The
// page tells the two apart by the design id.

import { SIDECAR_VERSION } from '../template-sidecar'
import { isHex } from './colour'
import { getCardDesign } from './designs'
import type { CardField, CardValues } from './types'

/** A picture saved with the card: its public URL and size in pixels. */
export interface AssetRef {
  url: string
  w: number
  h: number
}

export interface CardSidecar {
  version: typeof SIDECAR_VERSION
  templateId: string
  values: CardValues
  /** Always empty here. Kept so the file reads as a valid older sidecar. */
  logos: { front: null; back: null }
  assets: { logo: AssetRef | null; photo: AssetRef | null }
}

/** Longest each field can be, matching the editor. */
export const FIELD_MAX: Record<CardField, number> = {
  head: 50,
  biz: 40,
  area: 30,
  bhead: 50,
  msg: 220,
  name: 40,
  phone: 20,
  web: 40,
}

const FIELDS = Object.keys(FIELD_MAX) as CardField[]

export function buildCardSidecar(input: {
  templateId: string
  values: CardValues
  assets: { logo: AssetRef | null; photo: AssetRef | null }
}): CardSidecar {
  return {
    version: SIDECAR_VERSION,
    templateId: input.templateId,
    values: cleanValues(input.values) ?? input.values,
    logos: { front: null, back: null },
    assets: { logo: input.assets.logo ?? null, photo: input.assets.photo ?? null },
  }
}

/**
 * Parse a card sidecar (a JSON string or an object). Null for anything that
 * isn't one, so the page can say so instead of opening a broken editor. A
 * missing word is read as empty; a palette out of range falls back to the first.
 */
export function parseCardSidecar(raw: unknown): CardSidecar | null {
  let obj: unknown = raw
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(obj) || obj.version !== SIDECAR_VERSION) return null
  if (typeof obj.templateId !== 'string' || !getCardDesign(obj.templateId)) return null
  const values = cleanValues(obj.values, obj.templateId)
  if (!values) return null
  const assets = isRecord(obj.assets) ? obj.assets : {}
  return {
    version: SIDECAR_VERSION,
    templateId: obj.templateId,
    values,
    logos: { front: null, back: null },
    assets: { logo: parseAsset(assets.logo), photo: parseAsset(assets.photo) },
  }
}

function cleanValues(raw: unknown, templateId?: string): CardValues | null {
  if (!isRecord(raw)) return null
  const words = {} as Record<CardField, string>
  for (const k of FIELDS) words[k] = typeof raw[k] === 'string' ? (raw[k] as string).slice(0, FIELD_MAX[k]) : ''
  const design = templateId ? getCardDesign(templateId) : undefined
  let palette: CardValues['palette'] = 0
  if (raw.palette === 'custom' && isHex(raw.custom)) palette = 'custom'
  else if (typeof raw.palette === 'number' && Number.isInteger(raw.palette) && raw.palette >= 0) {
    palette = design && raw.palette >= design.pals.length ? 0 : raw.palette
  }
  const values: CardValues = { ...words, palette }
  if (palette === 'custom') values.custom = (raw.custom as string).toLowerCase()
  return values
}

function parseAsset(raw: unknown): AssetRef | null {
  if (!isRecord(raw)) return null
  const { url, w, h } = raw
  if (typeof url !== 'string' || !/^https?:\/\//.test(url)) return null
  if (typeof w !== 'number' || typeof h !== 'number' || !(w > 0) || !(h > 0)) return null
  return { url, w, h }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}
