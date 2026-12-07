'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { PenLine, Upload } from 'lucide-react'
import { CARD_DESIGNS, defaultValues, renderBack, renderFront } from './designs'
import { DETAIL_MAX, type CardDetails } from './details'
import { EntryCard, Lift, Postcard, Shelf, SvgArt, TILT } from './Postcard'
import { YourCards, type SavedDesign } from './YourCards'
import s from './cards.module.css'

// The older sixteen sit below the fold and bring the whole older template set
// with them, so they load after the rest of the page.
const OlderShelf = dynamic(() => import('./OlderShelf').then((m) => m.OlderShelf), { ssr: false })

/** "Your details": who the cards are from, with phone and website asked for once. */
function DetailsStrip({
  details,
  onChange,
  onContactFocus,
}: {
  details: CardDetails
  onChange: (patch: Partial<CardDetails>) => void
  onContactFocus: (on: boolean) => void
}) {
  const [editing, setEditing] = useState(false)
  const field = (k: keyof CardDetails, label: string, placeholder = '', type: 'text' | 'tel' = 'text', contact = false) => (
    <label className={s.fld}>
      <span className={s.fldLabel}>{label}</span>
      <input
        className={s.input}
        type={type}
        value={details[k]}
        maxLength={DETAIL_MAX[k]}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => onChange({ [k]: e.target.value })}
        onFocus={contact ? () => onContactFocus(true) : undefined}
        onBlur={contact ? () => onContactFocus(false) : undefined}
      />
    </label>
  )
  const line = [details.name, details.area].filter(Boolean).join(' · ')
  return (
    <section className={s.strip} aria-labelledby="your-details">
      <div className={s.stripL}>
        <h2 id="your-details">Your details</h2>
        {editing ? (
          <>
            <div className={s.stripEdit}>
              {field('biz', 'Business name')}
              {field('name', 'Your name')}
              {field('area', 'Area you cover')}
            </div>
            <button type="button" className={s.tbtn} style={{ marginTop: 10 }} onClick={() => setEditing(false)}>
              Done
            </button>
          </>
        ) : (
          <div className={s.stripWho}>
            <b>{details.biz || 'Your business'}</b>
            {line && <span>{line}</span>}
            <button type="button" className={s.tbtn} onClick={() => setEditing(true)}>
              Change
            </button>
          </div>
        )}
      </div>
      <div className={s.stripF}>
        {field('phone', 'Phone number', '01632 960 418', 'tel', true)}
        {field('web', 'Website', 'yourbusiness.co.uk', 'text', true)}
      </div>
      <p className={s.stripTip}>
        We took your name and business from your sign-up. Add a phone number and website once and they go on the back
        of every card.
      </p>
    </section>
  )
}

/** The eight designs in threes, then upload and the £75 design on a row of their own. */
function NewShelves({
  details,
  showBacks,
  onOpen,
  onUpload,
  onRequest,
}: {
  details: CardDetails
  showBacks: boolean
  onOpen: (id: string) => void
  onUpload: () => void
  onRequest: () => void
}) {
  const [flipped, setFlipped] = useState<Set<string>>(() => new Set())
  const cards = useMemo(
    () =>
      CARD_DESIGNS.map((d) => {
        const v = defaultValues(d, details)
        return {
          d,
          front: renderFront(d, v, {}, { mode: 'view', uid: `g-${d.id}` }),
          back: renderBack(d, v, {}, { mode: 'view', mock: true, uid: `gb-${d.id}` }),
        }
      }),
    [details]
  )
  function turn(id: string) {
    setFlipped((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  return (
    <>
      <Shelf
        label="Designs"
        items={cards.map(({ d, front, back }, i) => ({
          key: d.id,
          card: (
            <Lift rot={TILT[i % TILT.length]} onOpen={() => onOpen(d.id)} label={`Start with ${d.name}`}>
              <Postcard flipped={showBacks !== flipped.has(d.id)} front={<SvgArt svg={front} />} back={<SvgArt svg={back} />} />
            </Lift>
          ),
          meta: (
            <>
              <span className={s.name}>{d.name}</span>
              <span className={s.acts}>
                <button type="button" className={s.tbtn} onClick={() => turn(d.id)} aria-pressed={flipped.has(d.id)}>
                  Turn over
                </button>
              </span>
            </>
          ),
        }))}
      />
      <Shelf
        label="Other ways to make a card"
        items={[
          {
            key: 'upload',
            card: (
              <Lift rot={-0.5} onOpen={onUpload} label="Upload your own design">
                <EntryCard icon={<Upload aria-hidden="true" />} title="Upload your own design" line="A print-ready PDF" />
              </Lift>
            ),
            meta: <span className={s.name}>Your own design</span>,
          },
          {
            key: 'request',
            card: (
              <Lift rot={0.6} onOpen={onRequest} label="We design it for you, £75 one-off">
                <EntryCard icon={<PenLine aria-hidden="true" />} title="We design it for you" line="£75, one-off" />
              </Lift>
            ),
            meta: <span className={s.name}>Made by our designer</span>,
          },
        ]}
      />
    </>
  )
}

export function DesignsHome({
  details,
  onDetailsChange,
  designs,
  activeFront,
  activeBack,
  onOpenCard,
  onOpenOld,
  onUpload,
  onRequest,
  onEditSaved,
  onActiveChange,
  onRemoved,
}: {
  details: CardDetails
  onDetailsChange: (patch: Partial<CardDetails>) => void
  designs: SavedDesign[]
  activeFront: string | null
  activeBack: string | null
  onOpenCard: (designId: string) => void
  onOpenOld: (templateId: string) => void
  onUpload: () => void
  onRequest: () => void
  onEditSaved: (design: SavedDesign) => void
  onActiveChange: (front: string, back: string | null) => void
  onRemoved: (id: string) => void
}) {
  // Typing a phone number or website turns the cards over, to show where it goes.
  const [showBacks, setShowBacks] = useState(false)
  const returning = designs.length > 0
  const shelves = (
    <>
      <NewShelves details={details} showBacks={showBacks} onOpen={onOpenCard} onUpload={onUpload} onRequest={onRequest} />
      <OlderShelf details={details} onOpen={onOpenOld} />
    </>
  )

  if (!returning) {
    return (
      <>
        <div className={s.head}>
          <div>
            <h1 className={s.h1}>Designs</h1>
            <p className={s.intro}>
              Pick a card to start. Your business name is already on each one, and you can change any of the words.
            </p>
          </div>
        </div>
        <DetailsStrip details={details} onChange={onDetailsChange} onContactFocus={setShowBacks} />
        {shelves}
      </>
    )
  }

  return (
    <>
      <div className={s.head}>
        <div>
          <h1 className={s.h1}>Designs</h1>
          <p className={s.intro}>Edit your cards or start a new one.</p>
        </div>
      </div>
      <section className={s.sec} aria-labelledby="your-cards">
        <h2 className={s.h2} id="your-cards">
          Your cards
        </h2>
        <YourCards
          designs={designs}
          activeFront={activeFront}
          activeBack={activeBack}
          onEdit={onEditSaved}
          onActiveChange={onActiveChange}
          onRemoved={onRemoved}
        />
      </section>
      <section className={s.sec} aria-labelledby="start-new">
        <h2 className={s.h2} id="start-new">
          Start a new card
        </h2>
        <p className={s.sub}>Your details are already on each one.</p>
        {shelves}
      </section>
    </>
  )
}
