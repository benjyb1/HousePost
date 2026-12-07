'use client'

import { useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Plus, Redo2, Undo2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { newDesignPath, newDesignStamp } from '@/lib/utils/design-files'
import { useHistory } from '../useHistory'
import { LOGO_ACCEPT } from '../logo/load-logo-file'
import { isHex } from './colour'
import { CARD_DESIGNS, PLACEHOLDER, defaultValues, getCardDesign, renderBack, renderFront } from './designs'
import { embedFontCss } from './fonts'
import { blobToDataUrl, extFor, loadLogo, loadPhoto, PHOTO_ACCEPT, svgToPngBlob, type Picture } from './raster'
import { buildCardSidecar, FIELD_MAX, type AssetRef } from './sidecar'
import type { CardAssets, CardDesign, CardField, CardValues } from './types'
import type { CardDetails } from './details'
import { Postcard, SvgArt } from './Postcard'
import s from './cards.module.css'

/** Fields that live on the back: focusing one turns the card over. */
const BACK_FIELDS: CardField[] = ['bhead', 'msg', 'name', 'phone', 'web']

interface EdState {
  tid: string
  v: CardValues
  logo: Picture | null
  photo: Picture | null
}

/** Where the editor starts: a design, and for a saved card its words and pictures. */
export interface CardStart {
  designId: string
  values?: CardValues
  logo?: Picture | null
  photo?: Picture | null
  /** The saved card being edited, replaced by the new save. */
  rowId?: string | null
}

export interface SavedCard {
  front: string
  back: string
  rowId: string | null
  label: string
}

function fingerprint(st: EdState): string {
  return JSON.stringify([st.tid, st.v, st.logo?.url ?? '', st.photo?.url ?? ''])
}

function assetsOf(st: Pick<EdState, 'logo' | 'photo'>): CardAssets {
  return {
    logo: st.logo ? { href: st.logo.url, w: st.logo.w, h: st.logo.h } : null,
    photo: st.photo ? { href: st.photo.url, w: st.photo.w, h: st.photo.h } : null,
  }
}

/** The words carried over to another design: its own headlines replace ones still at the old default. */
function wordsFor(from: CardDesign, to: CardDesign, v: CardValues): CardValues {
  const next: CardValues = { ...v }
  if (v.head === from.head) next.head = to.head
  if (v.bhead === from.bhead) next.bhead = to.bhead
  if (v.palette !== 'custom') next.palette = 0
  return next
}

/** How wide a photo of this shape needs to be to cover the slot at full print size. */
function sharpWidth(slot: { w: number; h: number }, pic: { w: number; h: number }): number {
  return Math.ceil(Math.max(slot.w, (slot.h * pic.w) / pic.h))
}

export function CardEditor({
  start,
  details,
  userId,
  onBack,
  onSaved,
  onDirtyChange,
  guard = (fn) => fn(),
  onDetails,
}: {
  start: CardStart
  details: CardDetails
  userId: string
  onBack: () => void
  onSaved: (card: SavedCard) => void
  onDirtyChange?: (dirty: boolean) => void
  guard?: (action: () => void) => void
  /** The details on a saved card, so the next new card starts with them. */
  onDetails?: (details: CardDetails) => void
}) {
  const router = useRouter()
  const [first] = useState<EdState>(() => {
    const d = getCardDesign(start.designId) ?? CARD_DESIGNS[0]
    return { tid: d.id, v: start.values ?? defaultValues(d, details), logo: start.logo ?? null, photo: start.photo ?? null }
  })
  const history = useHistory<EdState>(first)
  const st = history.value
  const { undo, redo } = history
  const d = getCardDesign(st.tid) ?? CARD_DESIGNS[0]
  const v = st.v
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [saving, setSaving] = useState(false)
  const [savedFp, setSavedFp] = useState(() => fingerprint(first))
  const dirty = fingerprint(st) !== savedFp
  // Latest state for handlers that finish after a file loads.
  const stRef = useRef(st)
  useEffect(() => {
    stRef.current = st
  }, [st])
  // Focusing a field from a click on the card shouldn't turn the card over.
  const quiet = useRef(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const logoSet = useRef<HTMLFieldSetElement>(null)

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  // ⌘Z / Ctrl+Z undo, with Shift for redo.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const assets = useMemo(() => assetsOf(st), [st])
  const frontSvg = useMemo(() => renderFront(d, v, assets, { mode: 'edit', uid: 'edf' }), [d, v, assets])
  const backSvg = useMemo(() => renderBack(d, v, assets, { mode: 'edit', mock: true, uid: 'edb' }), [d, v, assets])

  // The strip of other designs trails the typing a little, so typing stays quick.
  const lag = useDeferredValue(st)
  const strip = useMemo(() => {
    const from = getCardDesign(lag.tid) ?? CARD_DESIGNS[0]
    const a = assetsOf(lag)
    return CARD_DESIGNS.map((t) => ({
      t,
      svg: renderFront(t, t.id === lag.tid ? lag.v : wordsFor(from, t, lag.v), a, { mode: 'view', uid: `sw-${t.id}` }),
    }))
  }, [lag])

  function setWord(k: CardField, value: string) {
    history.set({ ...st, v: { ...v, [k]: value } }, k)
  }

  function setPalette(i: number) {
    history.set({ ...st, v: { ...v, palette: i } })
  }

  function setCustom(colour: string) {
    history.set({ ...st, v: { ...v, palette: 'custom', custom: colour.toLowerCase() } }, 'custom')
  }

  function switchTo(id: string) {
    const to = getCardDesign(id)
    if (!to || to.id === st.tid) return
    history.set({ ...st, tid: to.id, v: wordsFor(d, to, v) })
  }

  function startAgain() {
    history.set({ ...st, v: defaultValues(d, details) })
  }

  async function onLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const pic = await loadLogo(file)
      history.set({ ...stRef.current, logo: pic })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load that logo')
    }
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const pic = await loadPhoto(file)
      history.set({ ...stRef.current, photo: pic })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load that photo')
    }
  }

  /** A click on the card: words focus their field, the photo button opens the file picker. */
  function onCardClick(e: MouseEvent) {
    const el = (e.target as Element).closest('[data-f],[data-act]')
    if (!el) return
    if (el.getAttribute('data-act') === 'photo') {
      photoInput.current?.click()
      return
    }
    const f = el.getAttribute('data-f')
    if (f === 'logo') {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      logoSet.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
      return
    }
    const input = document.getElementById(`card-${f}`) as HTMLInputElement | HTMLTextAreaElement | null
    if (!input) return
    quiet.current = true
    input.focus()
    input.select()
    quiet.current = false
  }

  function onFieldFocus(k: CardField) {
    if (quiet.current) return
    setSide(BACK_FIELDS.includes(k) ? 'back' : 'front')
  }

  async function storeAsset(pic: Picture, rowId: string, kind: 'logo' | 'photo'): Promise<AssetRef> {
    if (pic.stored) return { url: pic.stored, w: pic.w, h: pic.h }
    const storage = createClient().storage.from('postcard-designs')
    const path = `${userId}/design-logos/${rowId}-${kind}.${extFor(pic.blob)}`
    const up = await storage.upload(path, pic.blob, { upsert: true, contentType: pic.blob.type || 'image/png' })
    if (up.error) throw up.error
    return { url: `${storage.getPublicUrl(path).data.publicUrl}?v=${Date.now()}`, w: pic.w, h: pic.h }
  }

  async function saveCard() {
    const snap = st
    const design = d
    setSaving(true)
    try {
      // The print files: the same drawing as the screen, with the card fonts
      // and pictures inlined so nothing outside the file is needed.
      const [fontCss, logo, photo] = await Promise.all([
        embedFontCss(),
        snap.logo ? blobToDataUrl(snap.logo.blob) : Promise.resolve(null),
        snap.photo ? blobToDataUrl(snap.photo.blob) : Promise.resolve(null),
      ])
      const print: CardAssets = {
        logo: snap.logo && logo ? { href: logo, w: snap.logo.w, h: snap.logo.h } : null,
        photo: snap.photo && photo ? { href: photo, w: snap.photo.w, h: snap.photo.h } : null,
      }
      const [frontBlob, backBlob] = await Promise.all([
        svgToPngBlob(renderFront(design, snap.v, print, { mode: 'print', uid: 'pf', fontCss })),
        svgToPngBlob(renderBack(design, snap.v, print, { mode: 'print', uid: 'pb', fontCss })),
      ])

      // Each save gets its own pair of files, as the older editor does, so a
      // card already scheduled keeps printing what it was sent with.
      const supabase = createClient()
      const storage = supabase.storage.from('postcard-designs')
      const stamp = newDesignStamp()
      const frontPath = newDesignPath(userId, 'front', 'png', stamp)
      const backPath = newDesignPath(userId, 'back', 'png', stamp)
      const [fu, bu] = await Promise.all([
        storage.upload(frontPath, frontBlob, { upsert: false, contentType: 'image/png' }),
        storage.upload(backPath, backBlob, { upsert: false, contentType: 'image/png' }),
      ])
      if (fu.error) throw fu.error
      if (bu.error) throw bu.error
      const front = storage.getPublicUrl(frontPath).data.publicUrl
      const back = storage.getPublicUrl(backPath).data.publicUrl

      // One button: this becomes the card that's sent.
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postcard_design_url: front, postcard_design_back_url: back }),
      })
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: null }))
        throw new Error(error ?? 'Could not save your card. Please try again.')
      }
      setSavedFp(fingerprint(snap))

      // Then the library row and the editable copy. Best-effort: the card is
      // already saved and set, so a failure here mustn't undo that.
      let rowId: string | null = null
      try {
        const lib = await fetch('/api/postcards/designs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'template', front_url: front, back_url: back, label: design.name }),
        })
        const { design: row } = (await lib.json()) as { design?: { id?: string } }
        if (lib.ok && row?.id) {
          rowId = row.id
          const [logoRef, photoRef] = await Promise.all([
            snap.logo ? storeAsset(snap.logo, row.id, 'logo') : Promise.resolve(null),
            snap.photo && design.photo ? storeAsset(snap.photo, row.id, 'photo') : Promise.resolve(null),
          ])
          const sidecar = buildCardSidecar({ templateId: design.id, values: snap.v, assets: { logo: logoRef, photo: photoRef } })
          const up = await storage.upload(`${userId}/design-editor/${row.id}.json`, new Blob([JSON.stringify(sidecar)], { type: 'application/json' }), {
            upsert: true,
            contentType: 'application/json',
          })
          if (up.error) throw up.error
          // Editing a saved card replaces it. The old one is no longer the
          // card being sent, so the library lets it go; its files stay.
          if (start.rowId && start.rowId !== row.id) {
            await fetch(`/api/postcards/designs?id=${encodeURIComponent(start.rowId)}`, { method: 'DELETE' })
          }
        }
      } catch {
        /* the card is saved and set; only reopening it to edit may not work */
      }

      onDetails?.({ biz: snap.v.biz, name: snap.v.name, area: snap.v.area, phone: snap.v.phone, web: snap.v.web })
      // Home shows the card being sent: drop the remembered copy of it.
      router.refresh()
      onSaved({ front, back, rowId, label: design.name })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save your card. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const input = (k: CardField, label: string, type: 'text' | 'tel' = 'text') => (
    <label className={s.fld}>
      <span className={s.fldLabel}>{label}</span>
      <input
        id={`card-${k}`}
        className={s.input}
        type={type}
        value={v[k]}
        maxLength={FIELD_MAX[k]}
        placeholder={PLACEHOLDER[k]}
        autoComplete="off"
        onFocus={() => onFieldFocus(k)}
        onChange={(e) => setWord(k, e.target.value)}
      />
    </label>
  )

  const customValue = isHex(v.custom) ? v.custom : d.drive === 'bg' ? d.pals[0].bg : d.pals[0][d.drive]
  const slot = d.photo
  const needW = slot && st.photo ? sharpWidth(slot, st.photo) : 0
  const soft = st.photo && needW && st.photo.w < needW * 0.9

  return (
    <div>
      <button type="button" className={s.backlink} onClick={() => guard(onBack)}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All designs
      </button>
      <div className={s.edHead}>
        <h1 className={s.h1}>{d.name}</h1>
        <div className={s.edTools}>
          <button type="button" className={s.ibtn} onClick={undo} disabled={!history.canUndo} title="Undo (⌘Z)">
            <Undo2 aria-hidden="true" />
            Undo
          </button>
          <button type="button" className={s.ibtn} onClick={redo} disabled={!history.canRedo} title="Redo (⇧⌘Z)">
            <Redo2 aria-hidden="true" />
            Redo
          </button>
          <button type="button" className={s.ibtn} onClick={startAgain}>
            Start again
          </button>
        </div>
      </div>

      <div className={s.edBody}>
        <div className={s.cardCol}>
          <div className={s.stick}>
            <div onClick={onCardClick}>
              <Postcard edit flipped={side === 'back'} front={<SvgArt svg={frontSvg} />} back={<SvgArt svg={backSvg} />} />
            </div>
            <div className={s.bar}>
              <div className={s.seg} role="group" aria-label="Side of the card">
                <button type="button" aria-pressed={side === 'front'} onClick={() => setSide('front')}>
                  Front
                </button>
                <button type="button" aria-pressed={side === 'back'} onClick={() => setSide('back')}>
                  Back
                </button>
              </div>
              <span className={s.hint}>
                <span className={s.clickWord}>Click</span>
                <span className={s.tapWord}>Tap</span> any words on the card to change them
              </span>
            </div>
          </div>

          <div className={s.swt}>
            <div className={s.swtL} id="swt-label">
              Try your words on another design
            </div>
            <div className={s.swtRow} role="group" aria-labelledby="swt-label">
              {strip.map(({ t, svg }) => (
                <button key={t.id} type="button" aria-current={t.id === st.tid ? 'true' : undefined} onClick={() => switchTo(t.id)}>
                  <Postcard front={<SvgArt svg={svg} />} />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={s.form}>
          <fieldset>
            <legend>Front</legend>
            {input('head', 'Headline')}
            {input('biz', 'Business name')}
            {input('area', 'Area you cover')}
          </fieldset>

          <fieldset>
            <legend>Back</legend>
            {input('bhead', 'Headline')}
            <label className={s.fld}>
              <span className={s.fldLabel}>
                Message
                <span className={s.count}>
                  {v.msg.length} of {FIELD_MAX.msg}
                </span>
              </span>
              <textarea
                id="card-msg"
                className={s.input}
                rows={4}
                value={v.msg}
                maxLength={FIELD_MAX.msg}
                placeholder={PLACEHOLDER.msg}
                onFocus={() => onFieldFocus('msg')}
                onChange={(e) => setWord('msg', e.target.value)}
              />
            </label>
            {input('name', 'Your name')}
            {input('phone', 'Phone number', 'tel')}
            {input('web', 'Website')}
          </fieldset>

          <fieldset>
            <legend>Colour</legend>
            <div className={s.sw}>
              {d.pals.map((p, i) => (
                <button key={p.n} type="button" className={s.swb} aria-pressed={v.palette === i} onClick={() => setPalette(i)}>
                  <i>
                    <b style={{ background: p.bg }} />
                    <b style={{ background: d.drive === 'bg' ? p.ink : p[d.drive] }} />
                  </i>
                  {p.n}
                </button>
              ))}
              <label className={`${s.swb} ${v.palette === 'custom' ? s.on : ''}`}>
                <input type="color" value={customValue} onChange={(e) => setCustom(e.target.value)} aria-label="Your own colour" />
                Your own
              </label>
            </div>
          </fieldset>

          <fieldset ref={logoSet}>
            <legend>Logo</legend>
            <input ref={logoInput} type="file" accept={LOGO_ACCEPT} hidden onChange={onLogo} />
            {st.logo ? (
              <div className={s.picRow}>
                <span className={s.thumb}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
                  <img src={st.logo.url} alt="Your logo" />
                </span>
                <button type="button" className={`${s.btnG} ${s.sm}`} onClick={() => logoInput.current?.click()}>
                  Replace
                </button>
                <button type="button" className={`${s.tbtn} ${s.muted}`} onClick={() => history.set({ ...st, logo: null })}>
                  Remove
                </button>
              </div>
            ) : (
              <>
                <button type="button" className={s.btnG} onClick={() => logoInput.current?.click()}>
                  Add your logo
                </button>
                <p className={s.note}>
                  It goes on the front in place of your business name, and on the back. A PNG with a clear background
                  looks best.
                </p>
              </>
            )}
          </fieldset>

          {slot && (
            <fieldset>
              <legend>Photo</legend>
              <input ref={photoInput} type="file" accept={PHOTO_ACCEPT} hidden onChange={onPhoto} />
              {st.photo ? (
                <>
                  <div className={s.picRow}>
                    <span className={`${s.thumb} ${s.thumbPhoto}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
                      <img src={st.photo.url} alt="Your photo" />
                    </span>
                    <button type="button" className={`${s.btnG} ${s.sm}`} onClick={() => photoInput.current?.click()}>
                      Replace
                    </button>
                    <button type="button" className={`${s.tbtn} ${s.muted}`} onClick={() => history.set({ ...st, photo: null })}>
                      Remove
                    </button>
                  </div>
                  {soft ? (
                    <p className={s.warn}>
                      This photo is {st.photo.w} pixels wide, so it may print a little soft. {needW} or wider prints sharp.
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <button type="button" className={s.btnG} onClick={() => photoInput.current?.click()}>
                    <Plus aria-hidden="true" />
                    Add a photo of your work
                  </button>
                  <p className={s.note}>
                    Use one you took yourself, of a job you&apos;re proud of. Until then the card shows a drawing.
                  </p>
                </>
              )}
            </fieldset>
          )}

          <div className={s.save}>
            <button type="button" className={s.btn} onClick={saveCard} disabled={saving}>
              {saving ? 'Saving…' : 'Use this card'}
            </button>
            <span className={s.note}>You can change it whenever you like.</span>
          </div>
        </div>
      </div>
    </div>
  )
}
