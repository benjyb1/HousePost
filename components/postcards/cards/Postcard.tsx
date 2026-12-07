'use client'

import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { FileText } from 'lucide-react'
import s from './cards.module.css'

/** The small turn each card on a shelf has, in degrees, by position. */
export const TILT = [-1.3, 0.9, -0.6, 1.2, -1, 0.7, -0.8, 1.1]

/** One side of a card drawn from an SVG string. Every value in it is escaped by the renderer. */
export function SvgArt({ svg }: { svg: string }) {
  return <div className={s.art} dangerouslySetInnerHTML={{ __html: svg }} />
}

function isPdf(url: string) {
  return /\.pdf(\?|#|$)/i.test(url)
}

/** One side of a saved card: its print file, or a plain face for a PDF we can't draw. */
export function FileArt({ url }: { url: string | null }) {
  const [broken, setBroken] = useState(false)
  if (!url) return <PlainArt>No back of its own. The address side prints plain.</PlainArt>
  if (isPdf(url)) {
    return (
      <PlainArt>
        <FileText aria-hidden="true" />
        Your PDF
      </PlainArt>
    )
  }
  if (broken) return <PlainArt>Picture not available</PlainArt>
  // eslint-disable-next-line @next/next/no-img-element -- a public storage file, shown as saved
  return <img src={url} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
}

export function PlainArt({ children }: { children: ReactNode }) {
  return <div className={`${s.art} ${s.plain}`}>{children}</div>
}

/** An older template side, drawn as an image (they only use system fonts). */
export function SvgImage({ svg }: { svg: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- an inline SVG data URI
  return <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt="" loading="lazy" decoding="async" />
}

/** A postcard with two faces that turns over. */
export function Postcard({
  front,
  back,
  flipped = false,
  edit = false,
  className,
}: {
  front: ReactNode
  back?: ReactNode
  flipped?: boolean
  /** The editor's card: words can be clicked. */
  edit?: boolean
  className?: string
}) {
  return (
    <div className={[s.pc, flipped && s.flipped, edit && s.edit, className].filter(Boolean).join(' ')}>
      <div className={s.flip}>
        <div className={s.face} aria-hidden="true">
          {front}
        </div>
        {back !== undefined && (
          <div className={`${s.face} ${s.back}`} aria-hidden="true">
            {back}
          </div>
        )}
      </div>
    </div>
  )
}

/** A card on a shelf, turned a touch. With `onOpen` it's a button that straightens on hover. */
export function Lift({
  rot,
  onOpen,
  label,
  children,
}: {
  rot: number
  onOpen?: () => void
  label?: string
  children: ReactNode
}) {
  const style = { '--rot': `${rot}deg` } as CSSProperties
  if (!onOpen) return <div className={s.lift} style={style}>{children}</div>
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onOpen()
    }
  }
  return (
    <div role="button" tabIndex={0} aria-label={label} className={s.lift} style={style} onClick={onOpen} onKeyDown={onKeyDown}>
      {children}
    </div>
  )
}

/** A blank, dashed card standing in for upload or the £75 design. */
export function EntryCard({ icon, title, line }: { icon: ReactNode; title: string; line: string }) {
  return (
    <div className={s.pc}>
      <div className={s.ecard}>
        {icon}
        <b>{title}</b>
        <span>{line}</span>
      </div>
    </div>
  )
}

export interface ShelfItem {
  key: string
  card: ReactNode
  meta: ReactNode
}

/** Rows of cards with a name under each: threes by default, never fewer than two on a phone. */
export function Shelf({ items, per = 3, small = false, label }: { items: ShelfItem[]; per?: number; small?: boolean; label?: string }) {
  return (
    <div className={s.shelfWrap}>
      <ul className={`${s.shelf} ${small ? s.small : ''}`} style={{ '--per': per } as CSSProperties} aria-label={label}>
        {items.map((it) => (
          <li key={it.key} className={s.item}>
            {it.card}
            <div className={s.meta}>{it.meta}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}
