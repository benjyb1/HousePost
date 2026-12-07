'use client'

import { useMemo, useState } from 'react'
import { SVG_TEMPLATES } from '../svg-templates'
import { olderPrefill, type CardDetails } from './details'
import { Lift, Postcard, Shelf, SvgImage, TILT } from './Postcard'
import s from './cards.module.css'

/** The first sixteen templates, on a shelf of their own under the new designs. */
export function OlderShelf({ details, onOpen }: { details: CardDetails; onOpen: (templateId: string) => void }) {
  const [flipped, setFlipped] = useState<Set<string>>(() => new Set())
  const { biz, phone, web, area } = details
  const cards = useMemo(() => {
    const pre = olderPrefill({ biz, phone, web, area, name: '' })
    return SVG_TEMPLATES.map((t) => {
      const values = { ...t.defaults, ...pre }
      return { t, front: t.render(values), back: t.renderBack(values) }
    })
  }, [biz, phone, web, area])

  function turn(id: string) {
    setFlipped((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <section className={s.older} aria-labelledby="older-designs">
      <h2 className={s.h2} id="older-designs">
        Older designs
      </h2>
      <p className={s.sub}>Our first set. Cards made from these still open and edit as they do now.</p>
      <Shelf
        per={4}
        small
        label="Older designs"
        items={cards.map(({ t, front, back }, i) => ({
          key: t.id,
          card: (
            <Lift rot={+(TILT[(i + 3) % TILT.length] * 0.6).toFixed(2)} onOpen={() => onOpen(t.id)} label={`Start with ${t.name}`}>
              <Postcard flipped={flipped.has(t.id)} front={<SvgImage svg={front} />} back={<SvgImage svg={back} />} />
            </Lift>
          ),
          meta: (
            <>
              <span className={s.name}>{t.name}</span>
              <span className={s.acts}>
                <button type="button" className={s.tbtn} onClick={() => turn(t.id)} aria-pressed={flipped.has(t.id)}>
                  Turn over
                </button>
              </span>
            </>
          ),
        }))}
      />
    </section>
  )
}
