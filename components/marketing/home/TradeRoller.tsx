'use client'

import { useEffect, useRef } from 'react'
import styles from './home.module.css'

/*
  "Tactical marketing for time-pressed [tradespeople]", its own section on the
  homepage. The last word sits on an eight-sided drum seen through a slot one
  line high. It rests on a "stand-still" word (a category) for about 2s, then
  rolls for about 3s through a few examples from that category, slow, then
  fast, then slow, and settles on the next stand-still word.

  Freddie (7 Dec 2026) wants it to feel like a person spinning a tombola, not a
  loop: a random category each time, the examples shuffled, and a random number
  of them (2 at 20%, 3 at 50%, 4 at 30%). Words are written onto the drum's
  faces just before each roll, so the drum can show any number of words.

  CATEGORIES is a stopgap: Freddie is writing the real stand-still words and
  examples (an architect wouldn't call themselves a tradesperson). Swap them in
  here; nothing else needs to change.
*/
const CATEGORIES: { name: string; examples: string[] }[] = [
  { name: 'tradespeople', examples: ['builders', 'plumbers', 'electricians', 'kitchen fitters'] },
]

const FACES = 8
const STEP = 360 / FACES
const HOLD = 2000
const SPIN = 3000
// slow, then fast, then slow again
const EASE = 'cubic-bezier(.7, 0, .3, 1)'
// a little give in the timing, so no two rolls are quite the same
const jitter = (ms: number) => Math.round(ms * (0.92 + Math.random() * 0.16))

const drumAt = (k: number) => `translateZ(calc(var(--r) * -1)) rotateX(${-k * STEP}deg)`

function howMany(max: number) {
  const r = Math.random()
  const n = r < 0.2 ? 2 : r < 0.7 ? 3 : 4
  return Math.min(n, max)
}

function shuffled<T>(list: T[]) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function nextCategory(current: number) {
  if (CATEGORIES.length < 2) return current
  let n = current
  while (n === current) n = Math.floor(Math.random() * CATEGORIES.length)
  return n
}

export function TradeRoller() {
  const drumRef = useRef<HTMLSpanElement>(null)
  const srRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const drum = drumRef.current
    const slot = drum?.parentElement
    if (!drum || !slot) return
    const faces = Array.from(drum.children) as HTMLElement[]
    const label = (i: number) => faces[((i % FACES) + FACES) % FACES].firstElementChild as HTMLElement
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let at = 0 // the face showing now (counts up for ever; taken mod FACES)
    let cat = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let anims: Animation[] = []
    let rolling = false

    const show = (i: number) => faces.forEach((f, j) => { f.style.opacity = j === ((i % FACES) + FACES) % FACES ? '1' : '0' })
    const clear = () => {
      anims.forEach((a) => { try { a.cancel() } catch {} })
      anims = []
    }
    const rest = () => {
      clearTimeout(timer)
      timer = undefined
      clear()
      rolling = false
      drum.style.transform = drumAt(at)
      show(at)
    }
    const schedule = (ms = jitter(HOLD)) => {
      clearTimeout(timer)
      if (document.hidden) return
      timer = setTimeout(roll, ms)
    }

    const roll = () => {
      if (rolling) return
      rolling = true
      const examples = shuffled(CATEGORIES[cat].examples)
      const pass = examples.slice(0, howMany(examples.length))
      const next = nextCategory(cat)
      const words = [...pass, CATEGORIES[next].name]
      words.forEach((w, k) => { label(at + 1 + k).textContent = w })
      const end = at + words.length

      let done: Promise<Animation>
      if (reduce) {
        // no rolling: each word fades in where the last one was, one at a time
        let k = 0
        const stepOn = () => {
          at += 1
          drum.style.transform = drumAt(at)
          show(at)
          const fade = faces[at % FACES].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 })
          anims = [fade]
          k += 1
          if (k < words.length) timer = setTimeout(stepOn, 900)
          else finish()
        }
        const finish = () => {
          cat = next
          if (srRef.current) srRef.current.textContent = CATEGORIES[cat].name
          rolling = false
          schedule()
        }
        stepOn()
        return
      } else {
        const passing = Array.from({ length: words.length + 1 }, (_, k) => faces[(at + k) % FACES])
        passing.forEach((f) => { f.style.opacity = '1' })
        // look at the drum from the middle of the words going past, so none of them leans like italics
        const mid = passing.reduce((sum, f) => sum + (f.firstElementChild as HTMLElement).offsetWidth, 0) / passing.length / 2
        slot.style.perspectiveOrigin = `${mid.toFixed(1)}px 0.52em`
        const opts: KeyframeAnimationOptions = { duration: jitter(SPIN), easing: EASE, fill: 'both' }
        const spin = drum.animate([{ transform: drumAt(at) }, { transform: drumAt(end) }], opts)
        // the last example dims as it turns away under the slot, so no sliver of it is left when the drum stops
        const last = passing[words.length - 1].animate([{ opacity: 1 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], opts)
        anims = [spin, last]
        done = spin.finished
      }
      done
        .then(() => {
          if (!rolling) return
          at = end
          cat = next
          if (srRef.current) srRef.current.textContent = CATEGORIES[cat].name
          rest()
          schedule()
        })
        .catch(() => {})
    }

    const onVisibility = () => {
      if (document.hidden) rest()
      else schedule()
    }

    label(0).textContent = CATEGORIES[0].name
    document.addEventListener('visibilitychange', onVisibility)
    rest()
    schedule()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      clearTimeout(timer)
      clear()
      at = 0
      drum.style.transform = drumAt(0)
      show(0)
    }
  }, [])

  return (
    <h2 className={styles.rollLine}>
      <span className={styles.line}>Tactical marketing</span>
      <span className={styles.line}>for time-pressed</span>
      <span className={styles.srOnly} ref={srRef}>{CATEGORIES[0].name}</span>
      <span className={styles.roll} aria-hidden="true">
        <span className={styles.rollWin}>
          <span className={styles.drum} ref={drumRef}>
            {Array.from({ length: FACES }, (_, i) => (
              <span
                key={i}
                className={styles.face}
                style={{ transform: `rotateX(${i * STEP}deg) translateZ(var(--r))`, opacity: i === 0 ? 1 : 0 }}
              >
                <span>{i === 0 ? CATEGORIES[0].name : ''}</span>
              </span>
            ))}
          </span>
        </span>
      </span>
    </h2>
  )
}
