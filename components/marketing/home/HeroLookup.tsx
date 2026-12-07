'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { HOUSE_OUTLINE, HOUSE_WINDOW } from '@/components/brand/Logo'
import room from '@/public/home/room.jpg'
import s from './lookup.module.css'

// Zoopla research with Opinium, February 2025: 44% of buyers renovated within
// their first year of moving in.
const RENOVATE_SHARE = 0.44
const RADII = [1, 3, 5, 10]
// What the card shows before anyone types: a real answer for a real town.
const START = { postcode: 'GU7 1AA', radius: 5 }

type Answer = {
  postcode: string
  radius: number
  count: number
  averagePence: number | null
  capped: boolean
}

const miles = (r: number) => (r === 1 ? '1 mile' : `${r} miles`)
const gbp = (pence: number) =>
  (pence / 100).toLocaleString('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 })

/** Counts from 0 up to `to` whenever `to` changes; jumps straight there for reduced motion. */
function useCountUp(to: number | null, ms = 700) {
  const [shown, setShown] = useState<number | null>(to)
  useEffect(() => {
    if (to === null) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dur = reduce || to < 10 ? 0 : ms
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1
      setShown(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return shown
}

/**
 * The hero's homes-sold lookup: a postcode and a distance in, and the answer
 * printed on a postcard standing on a shelf, with an example card front
 * tucked behind it. Uses the public /api/houses-sold lookup.
 */
export function HeroLookup() {
  const [postcode, setPostcode] = useState(START.postcode)
  const [radius, setRadius] = useState(START.radius)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // A new card drops onto the shelf for each answer.
  const [drop, setDrop] = useState(0)
  const started = useRef(false)

  async function look(pc: string, r: number) {
    const raw = pc.toUpperCase().replace(/\s+/g, '')
    if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(raw)) {
      setError(/^[A-Z]{1,2}\d[A-Z\d]?$/.test(raw) ? 'That is the first half of a postcode. Add the rest, like GU7 1AA.' : 'Enter a full postcode, like GU7 1AA.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await fetch(`/api/houses-sold?postcode=${encodeURIComponent(raw)}&radius=${r}`)
      const data = await res.json()
      if (!data.ok) {
        setError(data.code === 'no_data' ? 'Sales data is being updated. Try again in a little while.' : data.error || 'We could not check that postcode.')
        return
      }
      setAnswer({ postcode: data.postcode, radius: r, count: data.count, averagePence: data.averagePricePence, capped: !!data.capped })
      setPostcode(data.postcode)
      setDrop((d) => d + 1)
    } catch {
      setError('We could not check that postcode just now. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    // the first lookup fills the card once on load
    look(START.postcode, START.radius)
  }, [])

  const shown = useCountUp(answer ? answer.count : null)
  const est = answer ? Math.round(answer.count * RENOVATE_SHARE) : 0
  const where = answer ?? { postcode: START.postcode, radius: START.radius }

  return (
    <div className={s.look}>
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault()
          look(postcode, radius)
        }}
        noValidate
      >
        <label className={s.sr} htmlFor="heroPostcode">Postcode</label>
        <input
          id="heroPostcode"
          className={`${s.field} ${s.pc}`}
          value={postcode}
          onChange={(e) => setPostcode(e.target.value)}
          autoComplete="postal-code"
          placeholder="Your postcode"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'heroLookErr' : undefined}
        />
        <label className={s.sr} htmlFor="heroRadius">Distance</label>
        <select id="heroRadius" className={s.field} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
          {RADII.map((r) => (
            <option key={r} value={r}>{miles(r)}</option>
          ))}
        </select>
        <button className={s.go} type="submit" disabled={busy}>{busy ? 'Looking…' : 'Look up'}</button>
      </form>
      {error && <p className={s.err} id="heroLookErr" role="alert">{error}</p>}

      <div className={s.shelfWrap}>
        <div className={s.stage}>
          {/* an example card front, as a studio might send it */}
          <div className={s.front} aria-hidden="true">
            <Image src={room} alt="" fill sizes="(max-width: 899px) 40vw, 260px" />
            <span>Welcome<br />home.</span>
          </div>

          <div className={s.card} key={drop} aria-live="polite">
            <div className={s.top}>
              <span>Within {miles(where.radius)} of {where.postcode}</span>
              <svg className={s.mark} viewBox="0 0 130 64" aria-hidden="true">
                <g className={s.stamp}>
                  <rect x="88" y="6" width="38" height="50" rx="1" />
                  <svg x="95" y="17" width="24" height="24" viewBox="0 0 3000 3000">
                    <path d={HOUSE_OUTLINE} fillRule="evenodd" />
                    <path className={s.win} d={HOUSE_WINDOW} fillRule="evenodd" />
                  </svg>
                </g>
                {/* the postmark, struck across the stamp */}
                <g className={s.post} fill="none" strokeWidth="1.3">
                  <circle cx="82" cy="32" r="19" />
                  <circle cx="82" cy="32" r="14.5" />
                  <path d="M8 23c6-4 10 4 16 0s10 4 16 0 10 4 16 0M8 32c6-4 10 4 16 0s10 4 16 0 10 4 16 0M8 41c6-4 10 4 16 0s10 4 16 0 10 4 16 0" />
                </g>
              </svg>
            </div>
            <div className={s.mid}>
              {answer?.capped && <span className={s.more}>More than</span>}
              <span className={s.num}>{shown === null ? ' ' : shown.toLocaleString('en-GB')}</span>
              <span className={s.lede}>
                {answer && answer.count === 0 ? 'homes sold in the latest month. A postcode nearer a town will show more.' : 'homes sold in the latest month'}
              </span>
            </div>
            <div className={s.foot}>
              {answer && answer.count > 0 ? (
                <>
                  <span>Average price {answer.averagePence !== null ? gbp(answer.averagePence) : 'not known'}</span>
                  <span>Around {est.toLocaleString('en-GB')} likely to renovate</span>
                </>
              ) : (
                <span>&nbsp;</span>
              )}
            </div>
          </div>
        </div>
        {/* painted with var(--color-shelf) and var(--color-shelf-edge); naming them here keeps Tailwind emitting both */}
        <div className={s.shelf} aria-hidden="true" />
      </div>

      <p className={s.src}>
        HM Land Registry, latest month of data. The renovation estimate uses research by Zoopla with Opinium, February 2025: 44% of
        buyers renovated within their first year.
      </p>
    </div>
  )
}
