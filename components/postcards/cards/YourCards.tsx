'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check } from 'lucide-react'
import { isDesignInUse } from '@/lib/utils/design-files'
import { FileArt, Lift, Postcard, Shelf, TILT } from './Postcard'
import s from './cards.module.css'

export type SavedDesign = {
  id: string
  label: string
  source: 'template' | 'upload'
  front_url: string
  back_url: string | null
  created_at: string
}

/**
 * "Your cards": every saved design on a shelf, the one being sent marked with
 * a tick. "Send this one instead" points the profile's two active-design
 * fields at another card through PATCH /api/settings, which is all the send
 * pipeline reads; Delete removes the library row (its files stay, for any
 * card already scheduled). Same calls as the library this replaces.
 */
export function YourCards({
  designs,
  activeFront,
  activeBack,
  onEdit,
  onActiveChange,
  onRemoved,
}: {
  designs: SavedDesign[]
  activeFront: string | null
  activeBack: string | null
  onEdit: (design: SavedDesign) => void
  onActiveChange: (front: string, back: string | null) => void
  onRemoved: (id: string) => void
}) {
  const router = useRouter()
  const [flipped, setFlipped] = useState<Set<string>>(() => new Set())
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const keepRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) keepRef.current?.focus()
  }, [confirming])

  function turn(id: string) {
    setFlipped((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function sendInstead(d: SavedDesign) {
    setBusy(d.id)
    try {
      // The front always changes. The back only when this card has one, so a
      // front-only card keeps the back that's already set.
      const payload: Record<string, string> = { postcard_design_url: d.front_url }
      if (d.back_url) payload.postcard_design_back_url = d.back_url
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: null }))
        throw new Error(error ?? 'Could not change the card we send. Please try again.')
      }
      onActiveChange(d.front_url, d.back_url ?? activeBack)
      toast.success('Done. That card goes out from now on.')
      router.refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not change the card we send. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  async function remove(d: SavedDesign) {
    setBusy(d.id)
    try {
      const res = await fetch(`/api/postcards/designs?id=${encodeURIComponent(d.id)}`, { method: 'DELETE' })
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: null }))
        throw new Error(error ?? 'Could not delete that card. Please try again.')
      }
      setConfirming(null)
      onRemoved(d.id)
      toast.success('Card deleted')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete that card. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const items = designs.map((d, i) => {
    const active = isDesignInUse(d, activeFront, activeBack)
    const isBusy = busy === d.id
    const meta =
      confirming === d.id ? (
        <>
          <span className={s.confirmQ}>Delete this card?</span>
          <span
            className={s.acts}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !isBusy) setConfirming(null)
            }}
          >
            <button type="button" className={`${s.tbtn} ${s.danger}`} onClick={() => remove(d)} disabled={isBusy}>
              {isBusy ? 'Deleting…' : 'Delete'}
            </button>
            <button ref={keepRef} type="button" className={s.tbtn} onClick={() => setConfirming(null)} disabled={isBusy}>
              Keep it
            </button>
          </span>
        </>
      ) : (
        <>
          <span className={s.name}>{d.label}</span>
          {active && (
            <span className={s.sending}>
              <Check strokeWidth={2.5} aria-hidden="true" />
              This is the card we send
            </span>
          )}
          <span className={`${s.acts} ${s.metaActs}`}>
            <button type="button" className={s.tbtn} onClick={() => turn(d.id)} aria-pressed={flipped.has(d.id)}>
              Turn over
            </button>
            <button type="button" className={s.tbtn} onClick={() => onEdit(d)} aria-label={`Edit ${d.label}`}>
              Edit
            </button>
            {!active && (
              <>
                <button type="button" className={s.tbtn} onClick={() => sendInstead(d)} disabled={isBusy}>
                  {isBusy ? 'Saving…' : 'Send this one instead'}
                </button>
                <button type="button" className={`${s.tbtn} ${s.muted}`} onClick={() => setConfirming(d.id)} aria-label={`Delete ${d.label}`}>
                  Delete
                </button>
              </>
            )}
          </span>
        </>
      )
    return {
      key: d.id,
      card: (
        <Lift rot={TILT[(i + 1) % TILT.length]} onOpen={() => onEdit(d)} label={`Edit ${d.label}`}>
          <Postcard flipped={flipped.has(d.id)} front={<FileArt url={d.front_url} />} back={<FileArt url={d.back_url} />} />
        </Lift>
      ),
      meta,
    }
  })

  return <Shelf items={items} label="Your cards" />
}
