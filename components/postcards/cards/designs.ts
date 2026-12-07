// The eight card designs added in Dec 2026, drawn as print-ready SVG.
//
// PRINT SPEC: A6 landscape plus 3mm bleed, 1819 × 1311 px at 300 DPI, the same
// canvas as the older templates in svg-templates/. Backgrounds and pictures run
// to the edge; text and logos stay inside the 71px safe line.
//
// THE BACK: the printer puts the address, postage and barcode on the right
// half, so a back only decorates the left half and is clipped at the fold
// (x = 910). Every back carries the opt-out line at the spot set in opt-out.ts.
//
// Positions below come from the approved mockup, where the card was measured
// in hundredths of its width. `c(n)` turns those into pixels on this canvas.

import { CARD_W, CARD_H, HALF_W, FONTS } from '../svg-templates/helpers'
import { OPT_OUT_TEXT, OPT_OUT_CX, OPT_OUT_BASELINE, OPT_OUT_SIZE, OPT_OUT_COLOUR } from '../opt-out'
import { contrast, isHex, lum, mix, readable } from './colour'
import { door, houses, kitchen, lamp, place, plan, room, sofa, tiles } from './drawings'
import { CARD_SANS } from './fonts'
import { block, blockUp, esc, layout, drawText, measure, type TextSpec } from './text'
import type { CardAssets, CardDesign, CardImage, CardValues, Palette, RenderOptions } from './types'

const U = CARD_W / 100
const c = (n: number) => n * U

/** The default back message, used on every design until the user changes it. */
export const DEFAULT_MESSAGE =
  "Congratulations on the new house. Whenever you're ready to start on it, big job or small, we're local and we'd be glad to help."

/** What an empty field says in the editor. Never printed. */
export const PLACEHOLDER = {
  head: 'Your headline',
  biz: 'Business name',
  area: 'Area you cover',
  bhead: 'Back headline',
  msg: 'Your message',
  name: 'Your name',
  phone: 'Phone number',
  web: 'Website',
} as const

type Ctx = { mode: 'print' | 'edit' | 'view'; uid: string }

const editing = (o: Ctx) => o.mode === 'edit'

function image(img: CardImage, x: number, y: number, w: number, h: number, fit: string): string {
  return `<image href="${esc(img.href)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" preserveAspectRatio="${fit}"/>`
}

/** A logo in a box, with a click target in the editor. */
function logoIn(img: CardImage, x: number, y: number, w: number, h: number, fit: string, o: Ctx): string {
  const pic = image(img, x, y, w, h, fit)
  if (!editing(o)) return pic
  return `<g data-f="logo"><rect class="hit" x="${(x - 10).toFixed(1)}" y="${(y - 10).toFixed(1)}" width="${(w + 20).toFixed(1)}" height="${(h + 20).toFixed(1)}" rx="8" fill="#000" fill-opacity="0"/>${pic}</g>`
}

/** The small capitals line naming the area, at the top of most fronts. */
function kick(v: CardValues, o: Ctx, x: number, top: number, w: number, fill: string): string {
  return block(
    { field: 'area', text: v.area, placeholder: PLACEHOLDER.area, x, top, w, face: 'sans600', size: c(1.65), lh: 1.25, ls: 0.24, upper: true, fill, maxLines: 2, minScale: 0.8 },
    editing(o)
  ).svg
}

/** The business name, or the logo in its place. `bottom` boxes grow upwards. */
function brand(
  v: CardValues,
  a: CardAssets,
  o: Ctx,
  t: Omit<TextSpec, 'text' | 'field' | 'placeholder'> & { bottom?: boolean },
  logo: { x: number; y: number; w: number; h: number; fit: string }
): { svg: string; h: number } {
  if (a.logo) return { svg: logoIn(a.logo, logo.x, logo.y, logo.w, logo.h, logo.fit, o), h: logo.h }
  const spec: TextSpec = { ...t, field: 'biz', text: v.biz, placeholder: PLACEHOLDER.biz }
  return t.bottom ? blockUp(spec, editing(o)) : block(spec, editing(o))
}

/** A photo slot: the user's photo, or a drawing with an "Add a photo" button in the editor. */
function photoSlot(a: CardAssets, o: Ctx, x: number, y: number, w: number, h: number, fallback: string): string {
  let s = a.photo
    ? `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" overflow="hidden">${image(a.photo, 0, 0, w, h, 'xMidYMid slice')}</svg>`
    : fallback
  if (editing(o)) {
    const label = a.photo ? 'Change photo' : 'Add a photo of your work'
    const bw = measure(label, 'sans600', 31) + 130
    const bx = x + w / 2 - bw / 2
    const by = y + h / 2 - 42
    s += `<g data-act="photo" style="cursor:pointer"><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="84" rx="10" fill="#ffffff" fill-opacity="0.94"/><path d="M${(bx + 48).toFixed(1)} ${by + 28}v28M${(bx + 34).toFixed(1)} ${by + 42}h28" stroke="#0f1f3d" stroke-width="5" stroke-linecap="round"/><text x="${(bx + 84).toFixed(1)}" y="${by + 53}" font-family="${CARD_SANS}" font-weight="600" font-size="31" fill="#0f1f3d">${label}</text></g>`
  }
  return s
}

const bg = (p: Palette) => `<rect width="${CARD_W}" height="${CARD_H}" fill="${p.bg}"/>`

/* ------------------------------------------------------------------ */

export const CARD_DESIGNS: CardDesign[] = [
  {
    id: 'soft-classic',
    name: 'Soft Classic',
    family: 'serif',
    drive: 'bg',
    photo: { w: CARD_W - c(54), h: CARD_H },
    head: 'Welcome home.',
    bhead: 'Hello from just down the road.',
    pals: [
      { n: 'Pale blue', bg: '#dde6ec', ink: '#1e3140', acc: '#5f7f96', deep: '#26425a', chair: '#8aa3b5' },
      { n: 'Sage', bg: '#e1e6d8', ink: '#25322a', acc: '#6f8564', deep: '#33492f', chair: '#9aac8c' },
      { n: 'Clay', bg: '#efe0d3', ink: '#43291f', acc: '#a96f50', deep: '#7a3f28', chair: '#c99478' },
      { n: 'Ink', bg: '#1f2a33', ink: '#f2ede4', acc: '#c7b083', deep: '#1f2a33', chair: '#5d6f7d' },
    ],
    front(v, p, a, o) {
      const px = c(54)
      return (
        bg(p) +
        photoSlot(a, o, px, 0, CARD_W - px, CARD_H, place(room(p), px, 0, CARD_W - px, CARD_H, 'xMidYMid slice')) +
        kick(v, o, c(7), c(8.5), c(42), p.acc) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(17), w: c(43), face: 'serif400', size: c(9.4), lh: 0.98, ls: -0.012, fill: p.ink, maxLines: 3, minScale: 0.55, maxH: c(52) - c(17) - 40 }, editing(o)).svg +
        `<rect x="${c(7).toFixed(1)}" y="${c(52).toFixed(1)}" width="${c(6).toFixed(1)}" height="${c(0.32).toFixed(1)}" fill="${p.acc}"/>` +
        brand(v, a, o, { x: c(7), top: c(56), w: c(42), face: 'sans600', size: c(2.5), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55 }, { x: c(7), y: c(55.5), w: c(40), h: c(8), fit: 'xMinYMin meet' }).svg
      )
    },
  },
  {
    id: 'georgian',
    name: 'Georgian Green',
    family: 'serif',
    drive: 'bg',
    head: 'Congratulations on the new house.',
    bhead: 'Welcome to the neighbourhood.',
    pals: [
      { n: 'Green', bg: '#3d5245', ink: '#efe5cf', acc: '#c9b78f', deep: '#3d5245', door: '#1c2320' },
      { n: 'Navy', bg: '#1f2d4a', ink: '#efe7d6', acc: '#c8b48a', deep: '#1f2d4a', door: '#8c2f2b' },
      { n: 'Oxblood', bg: '#5a2328', ink: '#f1e4d4', acc: '#d4b48c', deep: '#5a2328', door: '#1d2433' },
      { n: 'Charcoal', bg: '#2f3133', ink: '#ece6dc', acc: '#c9b07a', deep: '#2f3133', door: '#c99a3a' },
    ],
    front(v, p, a, o) {
      return (
        bg(p) +
        kick(v, o, c(7), c(8.5), c(50), p.acc) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(15.5), w: c(50), face: 'serif400', size: c(7.4), lh: 1, ls: -0.01, fill: p.ink, maxLines: 4, minScale: 0.55, maxH: 1000 - c(15.5) }, editing(o)).svg +
        brand(v, a, o, { x: c(7), top: CARD_H - c(8), w: c(48), face: 'sans600', size: c(2.5), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55, bottom: true }, { x: c(7), y: CARD_H - c(14), w: c(40), h: c(7), fit: 'xMinYMax meet' }).svg +
        place(door(p), c(58), c(5), c(38), CARD_H - c(5), 'xMidYMax meet')
      )
    },
  },
  {
    id: 'plaster',
    name: 'Plaster Pink',
    family: 'serif',
    drive: 'bg',
    head: 'Make it yours.',
    bhead: 'Here when you need us.',
    pals: [
      { n: 'Plaster', bg: '#e9c9bd', ink: '#3b2620', acc: '#a3574a', deep: '#7d3b30', sofa: '#4f6150', art: '#d9a441' },
      { n: 'Sage', bg: '#cfd9c5', ink: '#24301f', acc: '#5d7350', deep: '#3c5233', sofa: '#b5654a', art: '#e0b04c' },
      { n: 'Butter', bg: '#f0e2b3', ink: '#3a2f17', acc: '#a88534', deep: '#6b5420', sofa: '#2f4a5f', art: '#c45a3b' },
      { n: 'Sky', bg: '#cddfe9', ink: '#1d2f3b', acc: '#4f7690', deep: '#28485e', sofa: '#c78a3b', art: '#b6513c' },
    ],
    front(v, p, a, o) {
      // The headline stops above the floor lamp's shade (y ≈ 498).
      return (
        bg(p) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(7.5), w: c(46), face: 'serif400', size: c(10.6), lh: 0.95, ls: -0.015, fill: p.ink, maxLines: 3, minScale: 0.5, maxH: 352 }, editing(o)).svg +
        brand(v, a, o, { x: c(7), top: CARD_H - c(11.2), w: c(31), face: 'sans600', size: c(2.5), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55, bottom: true }, { x: c(7), y: CARD_H - c(17.5), w: c(30), h: c(7), fit: 'xMinYMax meet' }).svg +
        blockUp({ field: 'area', text: v.area, placeholder: PLACEHOLDER.area, x: c(7), top: CARD_H - c(7.5), w: c(31), face: 'sans500', size: c(1.9), lh: 1.2, fill: p.acc, maxLines: 1, minScale: 0.7 }, editing(o)).svg +
        place(sofa(p), c(40), c(21), c(57), c(47), 'xMidYMax meet')
      )
    },
  },
  {
    id: 'terrace',
    name: 'Terrace',
    family: 'sans',
    drive: 'brick',
    head: 'Welcome to the street.',
    bhead: 'Hello from just down the road.',
    pals: [
      { n: 'Brick', bg: '#efe8dc', ink: '#1f2a33', acc: '#9b4a32', deep: '#7f3b27', brick: '#b45e43', mortar: '#9c4f37', glass: '#2b3440', wall: '#d9cfbd', stone: '#ece5d6' },
      { n: 'Stucco', bg: '#e3e9ec', ink: '#1f2a33', acc: '#5c7184', deep: '#2f4356', brick: '#f3efe7', mortar: '#d8d1c4', glass: '#2b3440', wall: '#cfc8bb', stone: '#fbf9f4' },
      { n: 'London stock', bg: '#eef0ec', ink: '#22281f', acc: '#8a6a2f', deep: '#5e4a22', brick: '#cfae74', mortar: '#b8965e', glass: '#2b3440', wall: '#c9bfae', stone: '#efe9dc' },
      { n: 'Night', bg: '#1d2635', ink: '#f1ece2', acc: '#e9c46a', deep: '#1d2635', brick: '#3a4356', mortar: '#2e3647', glass: '#283041', wall: '#2a3243', stone: '#545e73', night: '1' },
    ],
    front(v, p, a, o) {
      const right = CARD_W - c(7)
      const roof = CARD_H - c(40)
      const b = brand(v, a, o, { x: right, top: c(8), w: c(30), face: 'sans600', size: c(2.2), lh: 1.15, fill: p.ink, anchor: 'end', maxLines: 2, minScale: 0.55 }, { x: right - c(26), y: c(7), w: c(26), h: c(6.5), fit: 'xMaxYMin meet' })
      const areaTop = (a.logo ? c(7) : c(8)) + b.h + 14
      return (
        bg(p) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(7.5), w: c(54), face: 'sans700', size: c(6.3), lh: 1.02, ls: -0.03, fill: p.ink, maxLines: 3, minScale: 0.5, maxH: roof - 40 - c(7.5) }, editing(o)).svg +
        b.svg +
        block({ field: 'area', text: v.area, placeholder: PLACEHOLDER.area, x: right, top: areaTop, w: c(30), face: 'sans600', size: c(1.5), lh: 1.25, ls: 0.2, upper: true, anchor: 'end', fill: p.acc, maxLines: 2, minScale: 0.8 }, editing(o)).svg +
        place(houses(p), 0, roof, CARD_W, c(40), 'xMidYMax slice')
      )
    },
  },
  {
    id: 'pendant',
    name: 'Pendant',
    family: 'sans',
    drive: 'bg',
    head: 'Settling in?',
    bhead: 'Here when you need us.',
    pals: [
      { n: 'Charcoal', bg: '#1e2022', ink: '#f2ece2', acc: '#f2c46d', deep: '#2a2c2f', shade: '#b88a48', board: '#141516' },
      { n: 'Forest', bg: '#1d2a23', ink: '#eee8da', acc: '#f0c978', deep: '#1d2a23', shade: '#a9874d', board: '#121b16' },
      { n: 'Plum', bg: '#2b1f2b', ink: '#f2e6e6', acc: '#f3b88a', deep: '#2b1f2b', shade: '#c08f6a', board: '#1c141c' },
      { n: 'Navy', bg: '#141d2e', ink: '#ecf0f6', acc: '#f4d58c', deep: '#141d2e', shade: '#9fb0c8', board: '#0d1320' },
    ],
    front(v, p, a, o) {
      return (
        bg(p) +
        place(lamp(p, o.uid), 0, 0, CARD_W, CARD_H, 'xMidYMid slice') +
        kick(v, o, c(7), c(8.5), c(44), p.acc) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(22), w: c(46), face: 'sans600', size: c(8.4), lh: 0.98, ls: -0.035, fill: p.ink, maxLines: 3, minScale: 0.5, maxH: 560 }, editing(o)).svg +
        brand(v, a, o, { x: c(7), top: CARD_H - c(8), w: c(44), face: 'sans600', size: c(2.5), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55, bottom: true }, { x: c(7), y: CARD_H - c(14), w: c(36), h: c(7), fit: 'xMinYMax meet' }).svg
      )
    },
  },
  {
    id: 'tiles',
    name: 'Hallway Tiles',
    family: 'sans',
    drive: 't1',
    head: 'Ready when you are.',
    bhead: 'Welcome to the neighbourhood.',
    pals: [
      { n: 'Terracotta', bg: '#f4eee4', ink: '#2a1f1a', acc: '#b5523a', deep: '#8c3b27', t1: '#b5523a', t2: '#1f1d1b', t3: '#e9dfcb', grout: '#efe6d6' },
      { n: 'Blue and white', bg: '#f3f2ee', ink: '#16243a', acc: '#2e4c7a', deep: '#2e4c7a', t1: '#f1eee6', t2: '#2e4c7a', t3: '#2e4c7a', grout: '#d5d1c6' },
      { n: 'Green', bg: '#f1f0e8', ink: '#1d2a22', acc: '#3f5a48', deep: '#2f4637', t1: '#3f5a48', t2: '#e8e0cc', t3: '#d9cfb8', grout: '#e4dccb' },
      { n: 'Grey', bg: '#f2f1ee', ink: '#1e1f21', acc: '#6c6c66', deep: '#3a3a36', t1: '#a3a29b', t2: '#222222', t3: '#e2ded4', grout: '#ebe8e1' },
    ],
    front(v, p, a, o) {
      return (
        bg(p) +
        place(tiles(p, o.uid), c(56), 0, c(44), CARD_H, 'xMidYMid slice') +
        kick(v, o, c(7), c(8.5), c(44), p.acc) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(15), w: c(44), face: 'sans700', size: c(6.6), lh: 1.02, ls: -0.03, fill: p.ink, maxLines: 4, minScale: 0.5, maxH: 700 }, editing(o)).svg +
        brand(v, a, o, { x: c(7), top: CARD_H - c(8), w: c(44), face: 'sans600', size: c(2.5), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55, bottom: true }, { x: c(7), y: CARD_H - c(14), w: c(40), h: c(7), fit: 'xMinYMax meet' }).svg
      )
    },
  },
  {
    id: 'floor-plan',
    name: 'Floor Plan',
    family: 'sans',
    drive: 'line',
    head: 'Got plans for the place?',
    bhead: 'Here when you need us.',
    pals: [
      { n: 'Pencil', bg: '#f5f2eb', ink: '#1f2a37', acc: '#55657a', deep: '#2c3a4f', line: '#2c3a4f' },
      { n: 'Blueprint', bg: '#1f3d66', ink: '#eef2f8', acc: '#a9c0e0', deep: '#1f3d66', line: '#e6edf7' },
      { n: 'Terracotta', bg: '#f5ede5', ink: '#3a2219', acc: '#a4523a', deep: '#8a3f2a', line: '#a4523a' },
      { n: 'Green', bg: '#eff1ea', ink: '#1e2b23', acc: '#4b6b57', deep: '#355343', line: '#355343' },
    ],
    front(v, p, a, o) {
      return (
        bg(p) +
        place(plan(p), c(41), c(5), c(54), c(62), 'xMidYMid meet') +
        kick(v, o, c(7), c(8.5), c(32), p.acc) +
        block({ field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: c(7), top: c(15), w: c(31), face: 'sans600', size: c(5.7), lh: 1.04, ls: -0.025, fill: p.ink, maxLines: 5, minScale: 0.5, maxH: 700 }, editing(o)).svg +
        brand(v, a, o, { x: c(7), top: CARD_H - c(8), w: c(31), face: 'sans600', size: c(2.4), lh: 1.15, fill: p.ink, maxLines: 2, minScale: 0.55, bottom: true }, { x: c(7), y: CARD_H - c(14), w: c(30), h: c(7), fit: 'xMinYMax meet' }).svg
      )
    },
  },
  {
    id: 'your-photo',
    name: 'Your Photo',
    family: 'sans',
    drive: 'bg',
    photo: { w: CARD_W, h: c(51) },
    head: 'Hello, neighbour.',
    bhead: 'Hello from just down the road.',
    pals: [
      { n: 'White', bg: '#fbfaf6', ink: '#1c2420', acc: '#7a8a72', deep: '#1c2420', unit: '#cfd6c4' },
      { n: 'Navy', bg: '#0f1f3d', ink: '#f4f1ea', acc: '#a9b9d6', deep: '#0f1f3d', unit: '#2f4466' },
      { n: 'Sage', bg: '#b9c3ad', ink: '#1e281f', acc: '#4b5d45', deep: '#3a4a35', unit: '#9fae93' },
      { n: 'Black', bg: '#161616', ink: '#f4f1ea', acc: '#c9c2b4', deep: '#161616', unit: '#3a3a3a' },
    ],
    front(v, p, a, o) {
      const ph = c(51)
      const left = c(7)
      const right = CARD_W - c(7)
      const mid = (ph + CARD_H - c(0.6)) / 2
      const ed = editing(o)
      // Right-hand column: the name (or logo) with the area under it.
      const bizSpec: TextSpec = { field: 'biz', text: v.biz, placeholder: PLACEHOLDER.biz, x: right, top: 0, w: c(34), face: 'sans600', size: c(2.3), lh: 1.15, anchor: 'end', fill: p.ink, maxLines: 2, minScale: 0.55 }
      const areaSpec: TextSpec = { field: 'area', text: v.area, placeholder: PLACEHOLDER.area, x: right, top: 0, w: c(34), face: 'sans600', size: c(1.5), lh: 1.25, ls: 0.2, upper: true, anchor: 'end', fill: p.acc, maxLines: 2, minScale: 0.85 }
      const bizL = a.logo ? null : layout(bizSpec, ed)
      const areaL = layout(areaSpec, ed)
      const topH = a.logo ? c(6) : bizL ? bizL.height : 0
      const gap = topH && areaL ? c(0.6) : 0
      const colH = topH + gap + (areaL ? areaL.height : 0)
      const colTop = mid - colH / 2
      const widest = (l: ReturnType<typeof layout>, s: TextSpec) =>
        l ? Math.max(...l.lines.map((line) => measure(line, s.face, l.size, s.ls ?? 0))) : 0
      const colW = a.logo ? c(30) : Math.max(widest(bizL, bizSpec), widest(areaL, areaSpec))
      let col = a.logo
        ? logoIn(a.logo, right - c(30), colTop, c(30), c(6), 'xMaxYMid meet', o)
        : drawText(bizSpec, bizL, colTop, ed)
      col += drawText(areaSpec, areaL, colTop + topH + gap, ed)
      const headSpec: TextSpec = { field: 'head', text: v.head, placeholder: PLACEHOLDER.head, balance: true, x: left, top: 0, w: Math.min(c(50), right - left - colW - c(3)), face: 'sans700', size: c(5.2), lh: 1, ls: -0.03, fill: p.ink, maxLines: 2, minScale: 0.55, maxH: c(10.4) }
      const headL = layout(headSpec, ed)
      return (
        photoSlot(a, o, 0, 0, CARD_W, ph, place(kitchen(p), 0, 0, CARD_W, ph, 'xMidYMid slice')) +
        `<rect x="0" y="${ph.toFixed(1)}" width="${CARD_W}" height="${(CARD_H - ph).toFixed(1)}" fill="${p.bg}"/>` +
        drawText(headSpec, headL, mid - (headL ? headL.height : 0) / 2, ed) +
        col
      )
    },
  },
]

export function getCardDesign(id: string): CardDesign | undefined {
  return CARD_DESIGNS.find((d) => d.id === id)
}

/** Is this design id one of the new card designs (as opposed to an older template)? */
export function isCardDesign(id: string | null | undefined): boolean {
  return !!id && CARD_DESIGNS.some((d) => d.id === id)
}

/** A palette built around the user's own colour. */
export function derive(d: CardDesign, colour: string): Palette {
  const p: Palette = { ...d.pals[0], n: 'Your colour' }
  if (d.drive === 'bg') {
    p.bg = colour
    p.ink = readable(colour)
    if (d.id !== 'pendant') p.acc = mix(colour, p.ink, 0.5)
    p.deep = lum(colour) < 0.12 ? colour : mix(colour, '#000000', 0.5)
    if (d.id === 'your-photo') p.unit = mix(colour, '#ffffff', 0.2)
    if (d.id === 'soft-classic') p.chair = mix(colour, '#000000', 0.2)
  } else {
    p[d.drive] = colour
    p.deep = lum(colour) < 0.12 ? colour : mix(colour, '#000000', 0.45)
    if (d.id === 'terrace') p.mortar = mix(colour, '#000000', 0.12)
    if (d.id === 'floor-plan' && lum(colour) > 0.45) {
      p.bg = mix(colour, '#000000', 0.78)
      p.ink = '#f2efe8'
    }
    // The accent is used for small text on the background, so keep it readable.
    p.acc = contrast(colour, p.bg) >= 3 ? colour : p.deep
  }
  return p
}

export function paletteFor(d: CardDesign, v: Pick<CardValues, 'palette' | 'custom'>): Palette {
  if (v.palette === 'custom' && isHex(v.custom)) return derive(d, v.custom)
  return d.pals[typeof v.palette === 'number' ? v.palette : 0] ?? d.pals[0]
}

/** A fresh card for a design, with the user's details filled in. */
export function defaultValues(d: CardDesign, details: Partial<Pick<CardValues, 'biz' | 'name' | 'area' | 'phone' | 'web'>> = {}): CardValues {
  return {
    head: d.head,
    bhead: d.bhead,
    msg: DEFAULT_MESSAGE,
    area: details.area ?? '',
    biz: details.biz ?? '',
    name: details.name ?? '',
    phone: details.phone ?? '',
    web: details.web ?? '',
    palette: 0,
  }
}

function svgDoc(inner: string, fontCss?: string): string {
  const style = fontCss ? `<defs><style>${fontCss}</style></defs>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">${style}${inner}</svg>`
}

function ctx(o: RenderOptions): Ctx {
  return { mode: o.mode ?? 'print', uid: (o.uid ?? 'hp').replace(/[^a-zA-Z0-9_-]/g, '') || 'hp' }
}

/** The front of the card as a complete SVG. */
export function renderFront(d: CardDesign, v: CardValues, a: CardAssets = {}, o: RenderOptions = {}): string {
  return svgDoc(d.front(v, paletteFor(d, v), a, ctx(o)), o.fontCss)
}

/** The back of the card as a complete SVG: design on the left half, the right half kept for the address. */
export function renderBack(d: CardDesign, v: CardValues, a: CardAssets = {}, o: RenderOptions = {}): string {
  const p = paletteFor(d, v)
  const x = ctx(o)
  const ed = editing(x)
  const L = c(8.5)
  const W = c(35.5)
  const TOP = c(7.5)
  const BOTTOM = CARD_H - c(8)

  // Bottom of the column, built upwards: phone and website, business, name.
  let y = BOTTOM
  let foot = ''
  const contact = (field: 'phone' | 'web', text: string): TextSpec => ({ field, text, placeholder: PLACEHOLDER[field], x: L, top: 0, w: W, face: 'sans600', size: c(2.05), lh: 1.35, fill: p.deep, maxLines: 1, minScale: 0.6 })
  const ph = layout(contact('phone', v.phone), ed)
  const wb = layout(contact('web', v.web), ed)
  if (ph || wb) {
    const lineH = c(2.05) * 1.35
    const gap = c(2.4)
    const pw = ph ? measure(ph.lines[0], 'sans600', ph.size) : 0
    const ww = wb ? measure(wb.lines[0], 'sans600', wb.size) : 0
    if (ph && wb && pw + gap + ww <= W) {
      y -= lineH
      foot += drawText(contact('phone', v.phone), ph, y, ed)
      foot += drawText({ ...contact('web', v.web), x: L + pw + gap, w: W - pw - gap }, wb, y, ed)
    } else {
      if (wb) {
        y -= wb.height
        foot += drawText(contact('web', v.web), wb, y, ed)
      }
      if (ph) {
        y -= ph.height
        foot += drawText(contact('phone', v.phone), ph, y, ed)
      }
    }
    y -= c(1.3)
  }
  const biz = blockUp({ field: 'biz', text: v.biz, placeholder: PLACEHOLDER.biz, x: L, top: y, w: W, face: 'sans400', size: c(2), lh: 1.3, fill: '#3a3f3c', maxLines: 2, minScale: 0.7 }, ed)
  y -= biz.h
  const name = blockUp({ field: 'name', text: v.name, placeholder: PLACEHOLDER.name, x: L, top: y, w: W, face: 'sans600', size: c(2.05), lh: 1.3, fill: '#1c2420', maxLines: 1, minScale: 0.7 }, ed)
  y -= name.h
  foot = name.svg + biz.svg + foot

  // Top of the column: logo, headline, message. Shrink both together until they fit.
  let top = TOP
  let logo = ''
  if (a.logo) {
    logo = logoIn(a.logo, L, top, c(24), c(5.2), 'xMinYMid meet', x)
    top += c(5.2) + c(2.6)
  }
  const room = y - c(2.2) - top
  const serif = d.family === 'serif'
  let head = ''
  let msg = ''
  for (let i = 0; i <= 10; i++) {
    const k = 1 - i * 0.04
    const last = i === 10
    const hs: TextSpec = serif
      ? { field: 'bhead', text: v.bhead, placeholder: PLACEHOLDER.bhead, balance: true, x: L, top, w: W, face: 'serif400', size: c(5) * k, lh: 1.02, ls: -0.01, fill: p.deep, maxLines: 3, minScale: 0.62 }
      : { field: 'bhead', text: v.bhead, placeholder: PLACEHOLDER.bhead, balance: true, x: L, top, w: W, face: 'sans700', size: c(3.9) * k, lh: 1.08, ls: -0.025, fill: p.deep, maxLines: 3, minScale: 0.62 }
    const hl = layout(hs, ed)
    const hh = hl ? hl.height : 0
    const ms: TextSpec = { field: 'msg', text: v.msg, placeholder: PLACEHOLDER.msg, x: L, top: 0, w: W, face: 'sans400', size: c(2.05) * Math.max(k, 0.72), lh: 1.48, fill: '#3a3f3c', maxLines: 9, minScale: 1 }
    const ml = layout(ms, ed)
    const mGap = hl && ml ? c(2.4) : 0
    const total = hh + mGap + (ml ? ml.height : 0)
    if (total <= room || last) {
      // On the last try, let the message cut itself short rather than run into the footer.
      const msFinal = total <= room ? ms : { ...ms, maxH: Math.max(0, room - hh - mGap) }
      const mlFinal = total <= room ? ml : layout(msFinal, ed)
      head = drawText(hs, hl, top, ed)
      msg = drawText(msFinal, mlFinal, top + hh + mGap, ed)
      break
    }
  }

  const band = lum(p.bg) > 0.5 ? p.acc : p.bg
  const left = `<rect x="0" y="0" width="${c(3.4).toFixed(1)}" height="${CARD_H}" fill="${band}"/>${logo}${head}${msg}${foot}`
  const mock = o.mock
    ? `<rect x="${(CARD_W - c(6.5) - c(9.6)).toFixed(1)}" y="${c(6.5).toFixed(1)}" width="${c(9.6).toFixed(1)}" height="${c(11.4).toFixed(1)}" fill="none" stroke="#bdbdbd" stroke-width="4" stroke-dasharray="12 9"/>` +
      `<text x="${(CARD_W - c(6.5) - c(4.8)).toFixed(1)}" y="${(c(6.5) + c(5.7) + 7).toFixed(1)}" text-anchor="middle" font-family="${CARD_SANS}" font-weight="500" font-size="${c(1.15).toFixed(1)}" fill="#a5a5a5">Postage</text>` +
      ['The Homeowner', '12 Sample Street', 'Your Town', 'AB1 2CD']
        .map((line, i) => `<text x="${c(57).toFixed(1)}" y="${(c(31) + c(1.95) * (1.1 + i * 1.5)).toFixed(1)}" font-family="${CARD_SANS}" font-weight="400" font-size="${c(1.95).toFixed(1)}" fill="#a3a3a3">${line}</text>`)
        .join('')
    : ''
  return svgDoc(
    `<rect width="${CARD_W}" height="${CARD_H}" fill="#ffffff"/>` +
      `<svg x="0" y="0" width="${HALF_W}" height="${CARD_H}" viewBox="0 0 ${HALF_W} ${CARD_H}" overflow="hidden">${left}</svg>` +
      mock +
      `<text id="opt-out" x="${OPT_OUT_CX}" y="${OPT_OUT_BASELINE}" text-anchor="middle" font-family="${FONTS.sans}" font-weight="400" font-size="${OPT_OUT_SIZE}" fill="${OPT_OUT_COLOUR}">${OPT_OUT_TEXT}</text>`,
    o.fontCss
  )
}
