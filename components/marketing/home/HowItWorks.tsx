'use client'

import Image from 'next/image'
import { Newsreader } from 'next/font/google'
import { useEffect, useRef } from 'react'
import { HOUSE_OUTLINE, HOUSE_WINDOW, Logo } from '@/components/brand/Logo'
import room from '@/public/home/room.jpg'
import hs from './home.module.css'
import s from './how.module.css'

/*
  "How it works": a 19s loop of the signed-in site beside the step list, to
  Freddie's timeline (7 Dec 2026). Between the steps a white card shows the
  step's number and name, and the step list on the right lights up the step
  that is playing.

     0.0  "1 · Create your postcard"
     1.0  hover "Upload your own", click "Browse designs"
     2.0  the design grid; one is picked; the logo drops in; the colour changes
     5.0  "2 · Set your patch"
     6.0  postcode typed; the radius slider widens the circle; Terraced and Flat off
     9.0  "3 · Pick your targets"
    10.0  20 new homes slide in and scroll past; 10 are ticked; Send
    13.0  "We handle the rest"
    14.0  one card moves Printed > Posted > On its way; the line under it fades in
    17.5  hold, fade to white, loop

  Everything is one Web Animations timeline: every element gets a keyframe
  list across the 19s, and they all play and pause together. It starts when
  the demo scrolls into view and pauses when it leaves. Every address, the
  postcode and the business are made up (no UK postcode area starts KX).
*/

const card = Newsreader({ subsets: ['latin'], variable: '--font-card', display: 'swap' })

const DL = 19000
const MOVE = 'cubic-bezier(.45,0,.25,1)'
const DRAG = 'cubic-bezier(.4,0,.3,1)'
const POP = 'cubic-bezier(.3,1.45,.55,1)'

const STEPS = [
  ['1', 'Create your postcard', 'Upload your own or use one of our easily customisable designs.'],
  ['2', 'Set your patch', 'Enter your postcode, how far you’re willing to travel and the types of homes you want to reach.'],
  ['3', 'Pick your targets', 'New homeowners appear every month. Just choose the ones you want to target and click send.'],
  ['', 'We handle the rest', 'We print and post your card, updating you along the way.'],
]
// when each step is the one playing
const WINDOWS = [[0, 5000], [5000, 9000], [9000, 13000], [13000, 18000]]

const KINDS = ['a', 'b', 'c', 'd', 'e', 'f'] as const
type Kind = (typeof KINDS)[number]
const NAMES = ['Soft Classic', 'Georgian Green', 'Plaster Pink', 'Navy Frame', 'Sage Arch', 'Terracotta']
const SWATCHES = ['#3d5245', '#1f3350', '#a9573a', '#5b3a55']
const POSTCODE = 'KX4 7RD'
const TYPES = ['Detached', 'Semi-detached', 'Terraced', 'Flat']
const STOPS = ['Printed', 'Posted', 'On its way']

// Terraced and Flat were switched off in step 2, so only these two kinds come through
const LEADS = [
  ['8 Larch Mews', 'Semi-detached · 0.2 mi', '£565,000'],
  ['21 Fennick Road', 'Detached · 0.3 mi', '£845,000'],
  ['3 Ashcombe Rise', 'Semi-detached · 0.4 mi', '£598,000'],
  ['47 Tallow Lane', 'Detached · 0.5 mi', '£910,000'],
  ['12 Orrin Close', 'Semi-detached · 0.6 mi', '£612,000'],
  ['6 Brackenhurst Way', 'Detached · 0.7 mi', '£1,050,000'],
  ['19 Pellow Street', 'Semi-detached · 0.9 mi', '£574,000'],
  ['2 Wexcombe Gardens', 'Detached · 1.1 mi', '£780,000'],
  ['33 Kestle Road', 'Semi-detached · 1.2 mi', '£640,000'],
  ['5 Hollin Court', 'Detached · 1.4 mi', '£925,000'],
  ['14 Sallow Drive', 'Semi-detached · 1.6 mi', '£587,000'],
  ['28 Copperfield Way', 'Detached · 1.9 mi', '£860,000'],
  ['7 Tamsin Row', 'Semi-detached · 2.1 mi', '£605,000'],
  ['40 Brenton Hill', 'Detached · 2.4 mi', '£1,180,000'],
  ['11 Fallowmere Road', 'Semi-detached · 2.7 mi', '£619,000'],
  ['1 The Glebe', 'Detached · 3.0 mi', '£1,320,000'],
  ['23 Mardle Avenue', 'Semi-detached · 3.4 mi', '£552,000'],
  ['9 Quarrendon Close', 'Detached · 3.8 mi', '£890,000'],
  ['16 Ivel Gardens', 'Semi-detached · 4.3 mi', '£598,000'],
  ['4 Sorrel Lane', 'Detached · 4.8 mi', '£975,000'],
]
const COUNTS = ['No homes picked', ...Array.from({ length: 10 }, (_, i) => `${i + 1} home${i ? 's' : ''} picked`)]

// The list scrolls 420px between 10.85s and 12.05s at a steady speed, under a
// pointer resting at y 237. Each ticked row is clicked as it passes the pointer
// (the first three before the list moves).
const ROW0 = 101 // centre of the first row on the stage
const RH = 34
const SCROLL = [10850, 12050, 420]
const HOLD_Y = 237
const passAt = (i: number) => Math.round(SCROLL[0] + (ROW0 + i * RH - HOLD_Y) / (SCROLL[2] / (SCROLL[1] - SCROLL[0])))
const TICKS: [number, number][] = [
  [0, 10450], [1, 10600], [3, 10750],
  ...[5, 6, 8, 10, 11, 13, 15].map((i) => [i, passAt(i)] as [number, number]),
]

// homes on the little map in step 2: x, y and kind
const HOUSES: [number, number, string][] = [
  [62, 64, 'd'], [150, 58, 's'], [192, 104, 't'], [88, 118, 'f'], [40, 172, 's'], [172, 186, 'd'],
  [132, 222, 't'], [72, 244, 'd'], [204, 246, 'f'], [112, 88, 's'], [28, 108, 't'], [206, 156, 's'],
  [152, 128, 'd'], [94, 194, 't'], [56, 214, 'f'], [184, 72, 'd'],
]

type Frame = [number, Keyframe, string?]

function Postcard({ kind, logo, done }: { kind: Kind; logo?: boolean; done?: boolean }) {
  const t = `${s.t} ${s.serif}`
  const brand = (
    <p className={s.brandLine}>
      Hart &amp; Co Interiors<span>Kestlebury</span>
    </p>
  )
  if (kind === 'a')
    return (
      <div className={s.pc}>
        <div className={`${s.face} ${s.pcA}`}>
          <div className={s.photo}><Image src={room} alt="" fill sizes="80px" /></div>
          <p className={`${s.mono} ${s.serif}`}>H&amp;C</p>
          <p className={t}>Welcome home.</p>
          {brand}
        </div>
      </div>
    )
  if (kind === 'b')
    return (
      <div className={s.pc}>
        <div className={`${s.face} ${s.pcB}`} data-k={logo && !done ? 'face' : undefined} style={done ? { background: SWATCHES[1] } : undefined}>
          <div className={s.door}>
            <div className={s.fan}>
              {[-62, -31, 0, 31, 62].map((d) => <i key={d} style={{ transform: `rotate(${d}deg)` }} />)}
              <b />
            </div>
            <div className={s.panels}><i /><i /><i /><i /></div>
            <div className={s.slot} />
          </div>
          <p className={t}>Congratulations on the new house.</p>
          {brand}
          {logo && <span className={`${s.badge} ${s.serif}`} data-k={done ? undefined : 'badge'}>H&amp;C</span>}
        </div>
      </div>
    )
  if (kind === 'c')
    return (
      <div className={s.pc}>
        <div className={`${s.face} ${s.pcC}`}>
          <div className={s.floor} />
          <div className={s.mirror} />
          <div className={s.sofa}>
            <i className={s.back} /><i className={s.armL} /><i className={s.armR} /><i className={s.seat} /><i className={s.cush} />
          </div>
          <p className={t}>Make it<br />yours.</p>
          {brand}
        </div>
      </div>
    )
  if (kind === 'd')
    return (
      <div className={s.pc}>
        <div className={`${s.face} ${s.pcD}`}>
          <div className={s.frame} />
          <p className={t}>New house, new chapter.</p>
          {brand}
        </div>
      </div>
    )
  if (kind === 'e')
    return (
      <div className={s.pc}>
        <div className={`${s.face} ${s.pcE}`}>
          <div className={s.arch} />
          <p className={t}>Hello, neighbour.</p>
          {brand}
        </div>
      </div>
    )
  return (
    <div className={s.pc}>
      <div className={`${s.face} ${s.pcF}`}>
        <div className={s.sun} />
        <p className={t}>Settling<br />in?</p>
        {brand}
      </div>
    </div>
  )
}

const Tick = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2.5 6.4l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function HowItWorks() {
  const boxRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => {
    const box = boxRef.current
    const ds = stageRef.current
    const ol = listRef.current
    if (!box || !ds || !ol) return
    const q = (k: string) => ds.querySelector(`[data-k="${k}"]`) as HTMLElement
    const qa = (k: string) => Array.from(ds.querySelectorAll(`[data-k="${k}"]`)) as HTMLElement[]
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const anims: Animation[] = []
    let built = false
    let inView = false
    let cancelled = false

    const fit = () => {
      const w = box.clientWidth
      if (w) ds.style.transform = `scale(${(w / 480).toFixed(4)})`
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)

    const loop = (node: Element | null, frames: Frame[]) => {
      if (!node) return
      const kf: Keyframe[] = frames.map(([t, props, easing]) => ({ ...props, offset: Math.min(1, Math.max(0, t / DL)), easing: easing || 'linear' }))
      if ((kf[0].offset as number) > 0) kf.unshift({ ...kf[0], offset: 0, easing: 'linear' })
      const last = kf[kf.length - 1]
      if ((last.offset as number) < 1) kf.push({ ...last, offset: 1, easing: 'linear' })
      for (let i = 1; i < kf.length; i++) if ((kf[i].offset as number) < (kf[i - 1].offset as number)) kf[i].offset = kf[i - 1].offset
      const a = node.animate(kf, { duration: DL, iterations: Infinity })
      a.pause()
      a.currentTime = 0
      anims.push(a)
    }
    const on = { opacity: 1 }
    const off = { opacity: 0 }
    // shown from a to b, with short fades
    const win = (node: Element | null, a: number, b: number, fade = 0) =>
      loop(node, [[0, off], [a - fade, off], [a, on], [b, on], [b + Math.max(fade, 10), off]])

    const build = () => {
      if (cancelled || built) return
      built = true
      // where things are on the stage, measured before anything moves
      const dsr = ds.getBoundingClientRect()
      const k = dsr.width / 480 || 1
      const pt = (el: Element | null, dx = 0.5, dy = 0.5) => {
        const r = (el as HTMLElement).getBoundingClientRect()
        return [(r.left - dsr.left + r.width * dx) / k, (r.top - dsr.top + r.height * dy) / k] as const
      }
      const up = pt(q('up'))
      const browse = pt(q('browse'))
      const pick = pt(q('pick'))
      const logoBtn = pt(q('logobtn'))
      const navy = pt(ds.querySelectorAll(`.${s.swatches} > span`)[1])
      const useBtn = pt(q('use'))
      const input = pt(q('input'), 0.35)
      const thumb = pt(q('thumb'))
      const terr = pt(q('chip-Terraced'))
      const flat = pt(q('chip-Flat'))
      const send = pt(q('send'))
      const chars = qa('ch')
      const typedLeft = chars[0] ? chars[0].offsetLeft : 0
      const caretX = chars.map((c) => c.offsetLeft + c.offsetWidth - typedLeft)

      // screens, title cards and the tabs
      loop(q('choose'), [[0, on], [1950, on], [2100, off], [18900, off], [18910, on]])
      loop(q('grid'), [[0, off], [1980, off], [2130, on], [2750, on], [2900, off]])
      loop(q('editor'), [[0, off], [2800, off], [2950, on], [5000, on], [5010, off]])
      win(q('patch'), 5010, 9000)
      win(q('targets'), 9010, 13000)
      win(q('tracker'), 13010, 18900)
      loop(q('tab-Designs'), [[0, on], [5000, on], [5010, off], [18900, off], [18910, on]])
      win(q('tab-Home'), 5010, 13000)
      win(q('tab-Tracking'), 13010, 18900)

      loop(q('t1'), [[0, on], [850, on], [1050, off], [18900, off], [18910, on]])
      const rise = (o: number): Keyframe => ({ opacity: o, transform: o ? 'none' : 'translateY(8px)' })
      loop(q('t1-in'), [[0, rise(0)], [80, rise(0), MOVE], [380, rise(1)], [1050, rise(1)], [1060, rise(0)]])
      ;([['t2', 5000], ['t3', 9000], ['t4', 13000]] as const).forEach(([key, t]) => {
        loop(q(key), [[0, off], [t - 150, off], [t, on], [t + 850, on], [t + 1000, off]])
        loop(q(`${key}-in`), [[0, rise(0)], [t - 100, rise(0), MOVE], [t + 200, rise(1)], [t + 1000, rise(1)], [t + 1010, rise(0)]])
      })
      loop(q('white'), [[0, off], [17900, off], [18700, on]])

      // 1. create your postcard
      loop(q('up-hi'), [[0, off], [1330, off], [1430, on], [1650, on], [1760, off]])
      loop(q('browse-hi'), [[0, off], [1760, off], [1860, on], [2100, on], [2110, off]])
      loop(q('browse'), [[0, { transform: 'none' }], [1880, { transform: 'none' }], [1920, { transform: 'scale(.97)' }], [2010, { transform: 'none' }]])
      qa('gcard').forEach((el, i) => {
        const t = 2120 + i * 45
        const hidden = { opacity: 0, transform: 'translateY(8px)' }
        const frames: Frame[] = [[0, hidden], [t, hidden, MOVE], [t + 220, { opacity: 1, transform: 'none' }]]
        if (i === 1) frames.push([2360, { opacity: 1, transform: 'none' }, MOVE], [2440, { opacity: 1, transform: 'translateY(-4px)' }])
        frames.push([2900, frames[frames.length - 1][1]], [2910, hidden])
        loop(el, frames)
      })
      win(q('ring'), 2490, 2900, 60)
      loop(q('edcard'), [[0, { transform: 'scale(.92)' }], [2850, { transform: 'scale(.92)' }, MOVE], [3200, { transform: 'none' }], [5000, { transform: 'none' }], [5010, { transform: 'scale(.92)' }]])
      const [lb1, lb2] = Array.from(q('logobtn').children) as HTMLElement[]
      loop(lb1, [[0, on], [3260, on], [3330, off], [5000, off], [5010, on]])
      win(lb2, 3330, 5000, 70)
      const drop = { opacity: 0, transform: 'translateY(-46px) scale(.7)' }
      loop(q('badge'), [[0, drop], [3270, drop, 'cubic-bezier(.4,0,.7,.4)'], [3520, { opacity: 1, transform: 'translateY(3px) scale(1.04)' }, 'ease-out'], [3680, { opacity: 1, transform: 'none' }], [5000, { opacity: 1, transform: 'none' }], [5010, drop]])
      loop(q('face'), [[0, { backgroundColor: SWATCHES[0] }], [3960, { backgroundColor: SWATCHES[0] }], [4260, { backgroundColor: SWATCHES[1] }], [5000, { backgroundColor: SWATCHES[1] }], [5010, { backgroundColor: SWATCHES[0] }]])
      loop(q('swring'), [[0, { transform: 'none' }], [3940, { transform: 'none' }, MOVE], [4120, { transform: 'translateX(32px)' }], [5000, { transform: 'translateX(32px)' }], [5010, { transform: 'none' }]])
      loop(q('use'), [[0, { transform: 'none' }], [4560, { transform: 'none' }], [4600, { transform: 'scale(.95)' }], [4690, { transform: 'none' }]])

      // 2. set your patch
      win(q('input-on'), 6400, 7050, 60)
      chars.forEach((c, i) => loop(c, [[0, off], [6450 + i * 85, off], [6460 + i * 85, on], [9000, on], [9010, off]]))
      const caret: Frame[] = [[0, { opacity: 0, transform: 'none' }], [6400, { opacity: 0, transform: 'none' }], [6410, { opacity: 1, transform: 'none' }]]
      caretX.forEach((x, i) => caret.push([6460 + i * 85, { opacity: 1, transform: `translateX(${x.toFixed(1)}px)` }]))
      caret.push([7050, caret[caret.length - 1][1]], [7060, { opacity: 0, transform: 'none' }])
      loop(q('caret'), caret)
      const pinOff = { opacity: 0, transform: 'translateY(-16px)' }
      loop(q('pin'), [[0, pinOff], [7000, pinOff, POP], [7260, { opacity: 1, transform: 'none' }], [9000, { opacity: 1, transform: 'none' }], [9010, pinOff]])
      const ring = (sc: number, o = 1): Keyframe => ({ opacity: o, transform: `scale(${sc})` })
      loop(q('circle'), [[0, ring(0.2, 0)], [7020, ring(0.2, 0)], [7260, ring(0.2)], [7350, ring(0.2), DRAG], [8000, ring(1)], [9000, ring(1)], [9010, ring(0.2, 0)]])
      loop(q('thumb'), [[0, { transform: 'none' }], [7350, { transform: 'none' }, DRAG], [8000, { transform: 'translateX(84px)' }], [9000, { transform: 'translateX(84px)' }], [9010, { transform: 'none' }]])
      loop(q('fill'), [[0, { transform: 'scaleX(0)' }], [7350, { transform: 'scaleX(0)' }, DRAG], [8000, { transform: `scaleX(${(84 / 190).toFixed(3)})` }], [9000, { transform: `scaleX(${(84 / 190).toFixed(3)})` }], [9010, { transform: 'scaleX(0)' }]])
      const vals = qa('val')
      loop(vals[0], [[0, on], [7560, on], [7620, off], [9000, off], [9010, on]])
      win(vals[1], 7620, 7780, 60)
      win(vals[2], 7840, 9000, 60)
      loop(q('on-Terraced'), [[0, on], [8420, on], [8500, off], [9000, off], [9010, on]])
      loop(q('on-Flat'), [[0, on], [8720, on], [8800, off], [9000, off], [9010, on]])
      qa('house').forEach((h) => {
        const kind = h.dataset.kind
        const t = kind === 't' ? 8440 : kind === 'f' ? 8740 : 0
        if (t) loop(h, [[0, on], [t, on], [t + 200, { opacity: 0.16 }], [9000, { opacity: 0.16 }], [9010, on]])
      })

      // 3. pick your targets
      const hide = { opacity: 0, transform: 'translateY(24px)' }
      loop(q('rows'), [
        [0, hide], [10050, hide, 'cubic-bezier(.2,.7,.3,1)'], [10420, { opacity: 1, transform: 'none' }],
        [SCROLL[0], { opacity: 1, transform: 'none' }], [SCROLL[1], { opacity: 1, transform: `translateY(-${SCROLL[2]}px)` }],
        [13000, { opacity: 1, transform: `translateY(-${SCROLL[2]}px)` }], [13010, hide],
      ])
      const rows = qa('lead')
      TICKS.forEach(([r, t]) => {
        const row = rows[r]
        if (!row) return
        win(row.querySelector('[data-k="tint"]'), t + 40, 13000, 60)
        win(row.querySelector('[data-k="tick"]'), t + 30, 13000, 50)
      })
      const counts = qa('count')
      loop(counts[0], [[0, on], [TICKS[0][1] + 20, on], [TICKS[0][1] + 60, off], [13000, off], [13010, on]])
      for (let i = 1; i <= 10; i++) {
        const a = TICKS[i - 1][1] + 60
        const b = i < 10 ? TICKS[i][1] + 20 : 13000
        loop(counts[i], [[0, off], [a - 40, off], [a, on], [b, on], [b + 40, off]])
      }
      win(q('send-on'), TICKS[0][1] + 80, 13000, 80)
      loop(q('send'), [[0, { transform: 'none' }], [12400, { transform: 'none' }], [12440, { transform: 'scale(.94)' }], [12540, { transform: 'none' }]])
      const toastOff = { opacity: 0, transform: 'translateY(-6px)' }
      loop(q('toast'), [[0, toastOff], [12500, toastOff, MOVE], [12660, { opacity: 1, transform: 'none' }], [13000, { opacity: 1, transform: 'none' }], [13010, toastOff]])

      // 4. we handle the rest
      const tc = (x: number, r: number, o = 1, y = 0): Keyframe => ({ opacity: o, transform: `translate(${x}px, ${y}px) rotate(${r}deg)` })
      loop(q('tcard'), [
        [0, tc(0, -4, 0, -18)], [14050, tc(0, -4, 0, -18), POP], [14380, tc(0, -2)],
        [14900, tc(0, -2), MOVE], [15400, tc(150, 1.5)],
        [15900, tc(150, 1.5), MOVE], [16400, tc(300, -1)],
        [18900, tc(300, -1)], [18910, tc(0, -4, 0, -18)],
      ])
      const stops = qa('stop')
      ;[14300, 15400, 16400].forEach((t, i) => win(stops[i], t, 18900, 120))
      const segs = qa('seg')
      ;[[14900, 15400], [15900, 16400]].forEach(([a, b], i) =>
        loop(segs[i], [[0, { transform: 'scaleX(0)' }], [a, { transform: 'scaleX(0)' }, MOVE], [b, { transform: 'scaleX(1)' }], [18900, { transform: 'scaleX(1)' }], [18910, { transform: 'scaleX(0)' }]]),
      )
      win(q('line'), 16900, 18900, 400)

      // the pointer
      const at = ([x, y]: readonly [number, number], o: number, sc = 1): Keyframe => ({ opacity: o, transform: `translate(${(x - 4).toFixed(1)}px, ${(y - 2).toFixed(1)}px) scale(${sc})` })
      const click = (p: readonly [number, number], t: number): Frame[] => [[t - 40, at(p, 1)], [t, at(p, 1, 0.85)], [t + 80, at(p, 1), MOVE]]
      const rest1 = [404, 360] as const
      const rest2 = [300, 380] as const
      const hold = [26, HOLD_Y] as const
      const cursor: Frame[] = [
        [0, at(rest1, 0)], [1000, at(rest1, 0)], [1150, at(rest1, 1), MOVE],
        [1400, at(up, 1)], [1650, at(up, 1), MOVE], [1860, at(browse, 1)],
        ...click(browse, 1900),
        [2400, at(pick, 1)], ...click(pick, 2470),
        [3220, at(logoBtn, 1)], ...click(logoBtn, 3260),
        [3920, at(navy, 1)], ...click(navy, 3960),
        [4540, at(useBtn, 1)], ...click(useBtn, 4600),
        [4760, at(useBtn, 1)], [4850, at(useBtn, 0)],
        [6000, at(rest2, 0)], [6080, at(rest2, 1), MOVE],
        [6340, at(input, 1)], ...click(input, 6380),
        [6990, at(input, 1), MOVE], [7260, at(thumb, 1)], [7320, at(thumb, 1, 0.85), DRAG],
        [8000, at([thumb[0] + 84, thumb[1]], 1, 0.85)], [8060, at([thumb[0] + 84, thumb[1]], 1), MOVE],
        [8380, at(terr, 1)], ...click(terr, 8420),
        [8680, at(flat, 1)], ...click(flat, 8720),
        [8860, at(flat, 0)],
        [10100, at(rest2, 0)], [10180, at(rest2, 1), MOVE],
        [10410, at([26, ROW0], 1)], ...click([26, ROW0], 10450),
        [10570, at([26, ROW0 + RH], 1)], ...click([26, ROW0 + RH], 10600),
        [10720, at([26, ROW0 + 3 * RH], 1)], ...click([26, ROW0 + 3 * RH], 10750),
        [10880, at(hold, 1)],
        ...TICKS.slice(3).flatMap(([, t]) => click(hold, t)),
        [12080, at(hold, 1), MOVE], [12360, at(send, 1)], ...click(send, 12440),
        [12760, at(send, 1)], [12880, at(send, 0)],
      ]
      loop(q('cursor'), cursor)

      // the step list beside the demo lights up the step that is playing
      if (!reduce) {
        const items = Array.from(ol.children) as HTMLElement[]
        const dim = { opacity: 0.42 }
        items.forEach((li, i) => {
          const [a, b] = WINDOWS[i]
          const bar = li.querySelector('[data-k="stepbar"]')
          if (i === 0) {
            loop(li, [[0, on], [b - 120, on], [b + 150, dim], [18500, dim], [18900, on]])
            loop(bar, [[0, on], [b - 120, on], [b + 150, off], [18500, off], [18900, on]])
          } else {
            loop(li, [[0, dim], [a - 120, dim], [a + 150, on], [b - 120, on], [b + 150, dim]])
            loop(bar, [[0, off], [a - 120, off], [a + 150, on], [b - 120, on], [b + 150, off]])
          }
        })
      }

      if (reduce) {
        // no motion: one still frame, the list of homes with ten ticked
        q('cursor').style.display = 'none'
        anims.forEach((a) => { a.currentTime = 12300 })
      }
      sync()
    }

    const sync = () => {
      if (!built) return
      const play = inView && !reduce && !document.hidden
      anims.forEach((a) => (play ? a.play() : a.pause()))
    }
    const io = new IntersectionObserver((en) => { inView = en[0].isIntersecting; sync() }, { threshold: 0.3 })
    io.observe(box)
    document.addEventListener('visibilitychange', sync)
    // the typed postcode is measured, so wait for the fonts
    document.fonts.ready.then(build)

    return () => {
      cancelled = true
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', sync)
      anims.forEach((a) => a.cancel())
    }
  }, [])

  return (
    <>
      <div
        className={s.demo}
        ref={boxRef}
        role="img"
        aria-label="A short loop of the Housepost site. A design is picked, a logo added and the colour changed. A postcode is typed, the distance widened and terraced homes and flats left out. Ten of twenty new homes are ticked and sent. One card then moves from Printed to Posted to On its way."
      >
        <div className={`${s.ds} ${card.variable}`} ref={stageRef} aria-hidden="true">
          <div className={s.bar}>
            <span className={s.brand}><Logo size="sm" /></span>
            <div className={s.tabs}>
              {['Home', 'Designs', 'Tracking'].map((t) => (
                <span key={t}><i data-k={`tab-${t}`} /><em>{t}</em></span>
              ))}
            </div>
          </div>

          {/* 1a. upload your own, or browse designs */}
          <div className={s.scene} data-k="choose" style={{ opacity: 1 }}>
            <p className={s.h}>Your postcard</p>
            <div className={s.tile} style={{ left: 18 }} data-k="up">
              <i className={s.tileHi} data-k="up-hi" />
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
              </svg>
              <b>Upload your own</b>
              <span>PDF, PNG or JPG</span>
            </div>
            <div className={s.tile} style={{ left: 248 }} data-k="browse">
              <i className={s.tileHi} data-k="browse-hi" />
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" />
                <rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" />
              </svg>
              <b>Browse designs</b>
              <span>Make one of ours your own</span>
            </div>
          </div>

          {/* 1b. the designs */}
          <div className={s.scene} data-k="grid">
            <p className={s.h}>Designs</p>
            <p className={s.hNote}>Pick one to make it yours</p>
            {KINDS.map((kind, i) => (
              <div key={kind} className={s.gCard} data-k="gcard" style={{ left: 18 + (i % 3) * 152, top: 46 + Math.floor(i / 3) * 128 }}>
                {i === 1 && <i className={s.ring} data-k="ring" />}
                <div data-k={i === 1 ? 'pick' : undefined}><Postcard kind={kind} /></div>
                <p className={s.gName}>{NAMES[i]}</p>
              </div>
            ))}
          </div>

          {/* 1c. make it yours */}
          <div className={s.scene} data-k="editor">
            <div className={s.edCard} data-k="edcard"><Postcard kind="b" logo /></div>
            <p className={s.edCap}>Georgian Green · front</p>
            <div className={s.panel}>
              <p className={s.lab}>Logo</p>
              <div className={s.logoBtn} data-k="logobtn">
                <span>+ Add logo</span>
                <span><span className={s.miniLogo}>H&amp;C</span>hart-co-logo.png</span>
              </div>
              <p className={s.lab}>Colour</p>
              <div className={s.swatches}>
                {SWATCHES.map((c) => <span key={c} style={{ background: c }} />)}
                <i className={s.swRing} data-k="swring" />
              </div>
              <div className={s.useBtn} data-k="use">Use this design</div>
            </div>
          </div>

          {/* 2. set your patch */}
          <div className={s.scene} data-k="patch">
            <p className={s.h}>Your patch</p>
            <p className={s.lab} style={{ top: 46 }}>Office postcode</p>
            <div className={s.input} data-k="input">
              <i className={s.inputOn} data-k="input-on" />
              <span className={s.typed}>{POSTCODE.split('').map((c, i) => <span key={i} data-k="ch">{c}</span>)}</span>
              <i className={s.caret} data-k="caret" />
            </div>
            <p className={s.lab} style={{ top: 116 }}>How far</p>
            <div className={s.val}>{['1 mile', '3 miles', '5 miles'].map((v) => <span key={v} data-k="val">{v}</span>)}</div>
            <div className={s.slider}><i className={s.fill} data-k="fill" /><i className={s.thumb} data-k="thumb" /></div>
            <p className={s.lab} style={{ top: 172 }}>Home types</p>
            <div className={s.chips}>
              {TYPES.map((t) => (
                <span key={t} className={s.chip} data-k={`chip-${t}`}>
                  {t}
                  <span className={s.chipOn} data-k={`on-${t}`}><Tick />{t}</span>
                </span>
              ))}
            </div>
            <div className={s.map}>
              <svg className={s.streets} viewBox="0 0 236 296" preserveAspectRatio="none" aria-hidden="true">
                <g style={{ fill: 'var(--color-map-block)' }}>
                  <rect x="10" y="12" width="96" height="62" rx="3" /><rect x="128" y="12" width="98" height="40" rx="3" />
                  <rect x="10" y="132" width="70" height="66" rx="3" /><rect x="164" y="122" width="62" height="78" rx="3" />
                  <rect x="10" y="222" width="100" height="64" rx="3" /><rect x="132" y="226" width="94" height="60" rx="3" />
                </g>
                <rect x="96" y="128" width="52" height="58" rx="4" style={{ fill: 'var(--color-map-park)' }} />
                <g fill="none" strokeLinecap="round">
                  <path d="M-10 96 C 70 90, 150 104, 246 92" style={{ stroke: 'var(--color-map-road-edge)' }} strokeWidth="12" />
                  <path d="M-10 96 C 70 90, 150 104, 246 92" style={{ stroke: 'var(--color-map-road)' }} strokeWidth="9" />
                  <path d="M118 -10 C 112 80, 126 200, 116 306" style={{ stroke: 'var(--color-map-road-edge)' }} strokeWidth="12" />
                  <path d="M118 -10 C 112 80, 126 200, 116 306" style={{ stroke: 'var(--color-map-road)' }} strokeWidth="9" />
                  <path d="M-10 210 L 246 214" stroke="#fff" strokeWidth="6" />
                </g>
              </svg>
              {HOUSES.map(([x, y, kind]) => (
                <svg key={`${x}-${y}`} className={s.mHouse} style={{ left: x, top: y }} viewBox="0 0 3000 3000" data-k="house" data-kind={kind}>
                  <path d={HOUSE_OUTLINE} fill="currentColor" fillRule="evenodd" />
                  <path d={HOUSE_WINDOW} fill="currentColor" fillRule="evenodd" />
                </svg>
              ))}
              <div className={s.circle}><i data-k="circle" /></div>
              <svg className={s.pin} data-k="pin" viewBox="0 0 22 28">
                <path d="M11 27s9-9.2 9-16a9 9 0 1 0-18 0c0 6.8 9 16 9 16z" style={{ fill: 'var(--color-navy)' }} />
                <circle cx="11" cy="11" r="3.4" fill="#fff" />
              </svg>
            </div>
          </div>

          {/* 3. pick your targets */}
          <div className={s.scene} data-k="targets">
            <p className={s.h}>Home</p>
            <p className={s.hNote}>20 new homes this month</p>
            <div className={s.list}>
              <div className={s.rows} data-k="rows">
                {LEADS.map(([street, meta, price]) => (
                  <div key={street} className={s.row} data-k="lead">
                    <i className={s.tint} data-k="tint" />
                    <span className={s.cb}><i data-k="tick" /></span>
                    <span className={s.addr}><b>{street}</b><span>{meta}</span></span>
                    <span className={s.price}>{price}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className={s.foot}>
              <div className={s.count}>{COUNTS.map((c) => <span key={c} data-k="count">{c}</span>)}</div>
              <div className={s.send} data-k="send">Send<i data-k="send-on">Send</i></div>
            </div>
            <div className={s.toast} data-k="toast">10 cards are off to print</div>
          </div>

          {/* 4. we handle the rest */}
          <div className={s.scene} data-k="tracker">
            <p className={s.h}>Tracking</p>
            <div className={s.trackCard} data-k="tcard"><Postcard kind="b" logo done /></div>
            <div className={s.track}>
              <i className={s.seg} style={{ left: 0 }} data-k="seg" />
              <i className={s.seg} style={{ left: '50%' }} data-k="seg" />
              {STOPS.map((name, i) => (
                <span key={name} className={s.stop} style={{ left: `${i * 50}%` }}>
                  <i data-k="stop" />
                  <b className={s.stopName}>{name}</b>
                </span>
              ))}
            </div>
            <p className={s.line} data-k="line">We print, post and track each postcard, updating you along the way.</p>
          </div>

          {/* the title cards between the steps */}
          <div className={`${s.title} ${s.first}`} data-k="t1">
            <div className={s.tIn} data-k="t1-in"><span className={s.num}>1</span><p className={s.tt}>Create your postcard</p></div>
          </div>
          <div className={s.title} data-k="t2">
            <div className={s.tIn} data-k="t2-in"><span className={s.num}>2</span><p className={s.tt}>Set your patch</p></div>
          </div>
          <div className={s.title} data-k="t3">
            <div className={s.tIn} data-k="t3-in"><span className={s.num}>3</span><p className={s.tt}>Pick your targets</p></div>
          </div>
          <div className={s.title} data-k="t4">
            <div className={s.tIn} data-k="t4-in"><p className={`${s.tt} ${s.big}`}>We handle the rest</p></div>
          </div>
          <div className={s.white} data-k="white" />

          <svg className={s.cursor} data-k="cursor" viewBox="0 0 24 24">
            <path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.8 L11.6 14 L18 14 Z" fill="#fff" stroke="#1c2420" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <div>
        <h2 className={hs.secH} id="how-h">How it works</h2>
        <ol className={hs.howSteps} ref={listRef}>
          {STEPS.map(([n, title, text]) => (
            <li key={title} className={`${s.step} ${n ? '' : hs.rest}`}>
              <i className={s.stepBar} data-k="stepbar" aria-hidden="true" />
              <span className={hs.n} aria-hidden={n ? undefined : true}>{n}</span>
              <div><b>{title}</b><span className={hs.d}>{text}</span></div>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}
