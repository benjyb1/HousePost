'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useLeaveGuard } from '@/components/layout/LeaveGuardProvider'
import { parseSidecar, type TemplateSidecar } from '@/components/postcards/template-sidecar'
import { DesignsHome } from '@/components/postcards/cards/DesignsHome'
import { CardSaved } from '@/components/postcards/cards/CardSaved'
import type { CardStart, SavedCard } from '@/components/postcards/cards/CardEditor'
import type { SavedDesign } from '@/components/postcards/cards/YourCards'
import { parseCardSidecar } from '@/components/postcards/cards/sidecar'
import { isCardDesign } from '@/components/postcards/cards/designs'
import { loadStoredPicture } from '@/components/postcards/cards/raster'
import {
  DETAIL_KEYS,
  detailsFromProfile,
  olderPrefill,
  readStoredDetails,
  storeDetails,
  type CardDetails,
} from '@/components/postcards/cards/details'
import { SVG_TEMPLATE_NAMES } from '@/components/postcards/svg-templates/names'
import { createClient } from '@/lib/supabase/client'
import chrome from '@/components/portal/page-chrome.module.css'
import s from '@/components/postcards/cards/cards.module.css'

/** Shown for the moment it takes to fetch a design tool's code. */
function ToolLoading() {
  return (
    <div role="status" className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-ink-2">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      Loading…
    </div>
  )
}

// Each tool is only used once a card is picked, so its code is fetched then
// rather than with the page. All of them are browser-only.
const CardEditor = dynamic(() => import('@/components/postcards/cards/CardEditor').then((m) => m.CardEditor), {
  ssr: false,
  loading: () => <ToolLoading />,
})
const SvgTemplateEditor = dynamic(
  () => import('@/components/postcards/SvgTemplateEditor').then((m) => m.SvgTemplateEditor),
  { ssr: false, loading: () => <ToolLoading /> }
)
const UploadCustomDesign = dynamic(
  () => import('@/components/postcards/UploadCustomDesign').then((m) => m.UploadCustomDesign),
  { ssr: false, loading: () => <ToolLoading /> }
)
const CustomDesignBrief = dynamic(
  () => import('@/components/postcards/CustomDesignBrief').then((m) => m.CustomDesignBrief),
  { ssr: false, loading: () => <ToolLoading /> }
)

type View =
  | { kind: 'home' }
  | { kind: 'card'; start: CardStart }
  | { kind: 'template'; templateId?: string; resume?: TemplateSidecar | null }
  | { kind: 'upload'; start: { front: string; back: string | null } | null }
  | { kind: 'request' }
  | { kind: 'saved'; card: SavedCard }

type Loaded = {
  userId: string
  designs: SavedDesign[]
  activeFront: string | null
  activeBack: string | null
}

const NO_DETAILS: CardDetails = { biz: '', name: '', area: '', phone: '', web: '' }

export default function PostcardDesignPage() {
  const { setDirty, guard } = useLeaveGuard()
  const [view, setView] = useState<View>({ kind: 'home' })
  const [data, setData] = useState<Loaded | null>(null)
  const [details, setDetails] = useState<CardDetails>(NO_DETAILS)
  const [opening, setOpening] = useState(false)

  const load = useCallback(async () => {
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return
    try {
      const [designsRes, settingsRes] = await Promise.all([
        fetch('/api/postcards/designs', { cache: 'no-store' }),
        fetch('/api/settings', { cache: 'no-store' }),
      ])
      if (!designsRes.ok || !settingsRes.ok) throw new Error('load')
      const { designs } = (await designsRes.json()) as { designs?: SavedDesign[] }
      const { profile } = await settingsRes.json()
      setData({
        userId: user.id,
        designs: designs ?? [],
        activeFront: profile?.postcard_design_url ?? null,
        activeBack: profile?.postcard_design_back_url ?? null,
      })
      setDetails({ ...detailsFromProfile(profile), ...readStoredDetails(user.id) })
    } catch {
      toast.error('Could not load your designs. Please refresh the page.')
      setData((prev) => prev ?? { userId: user.id, designs: [], activeFront: null, activeBack: null })
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Each screen starts at the top.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view])

  function changeDetails(patch: Partial<CardDetails>) {
    const next = { ...details, ...patch }
    setDetails(next)
    if (data) storeDetails(data.userId, next)
  }

  /** A saved card's details become the start for the next one; blanks don't wipe what's there. */
  function learnDetails(saved: CardDetails) {
    const next = { ...details }
    for (const k of DETAIL_KEYS) if (saved[k].trim()) next[k] = saved[k]
    setDetails(next)
    if (data) storeDetails(data.userId, next)
  }

  function home() {
    setView({ kind: 'home' })
    void load()
  }

  /** "Edit" on a saved card: open it in whichever tool made it. */
  async function editSaved(design: Pick<SavedDesign, 'id' | 'source' | 'front_url' | 'back_url'>) {
    if (!data) return
    if (design.source === 'upload') {
      setView({ kind: 'upload', start: { front: design.front_url, back: design.back_url } })
      return
    }
    setOpening(true)
    try {
      const supabase = createClient()
      const path = `${data.userId}/design-editor/${design.id}.json`
      const { publicUrl } = supabase.storage.from('postcard-designs').getPublicUrl(path).data
      const res = await fetch(`${publicUrl}?t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error('missing')
      const text = await res.text()
      const card = parseCardSidecar(text)
      if (card) {
        const pic = (ref: { url: string; w: number; h: number } | null) =>
          ref ? loadStoredPicture(ref).catch(() => null) : Promise.resolve(null)
        const [logo, photo] = await Promise.all([pic(card.assets.logo), pic(card.assets.photo)])
        setView({ kind: 'card', start: { designId: card.templateId, values: card.values, logo, photo, rowId: design.id } })
        return
      }
      const older = parseSidecar(text)
      if (!older || isCardDesign(older.templateId)) throw new Error('invalid')
      setView({ kind: 'template', resume: older })
    } catch {
      toast('This design was saved before in-browser editing, so it can’t be reopened to edit.')
    } finally {
      setOpening(false)
    }
  }

  const back = (
    <button type="button" className={s.backlink} onClick={() => guard(home)}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      All designs
    </button>
  )

  let body: React.ReactNode
  if (!data) {
    body = (
      <>
        <h1 className={s.h1}>Designs</h1>
        <ToolLoading />
      </>
    )
  } else if (view.kind === 'card') {
    body = (
      <CardEditor
        key={`${view.start.designId}-${view.start.rowId ?? 'new'}`}
        start={view.start}
        details={details}
        userId={data.userId}
        onBack={home}
        guard={guard}
        onDirtyChange={setDirty}
        onDetails={learnDetails}
        onSaved={(card) => setView({ kind: 'saved', card })}
      />
    )
  } else if (view.kind === 'saved') {
    const { card } = view
    body = (
      <CardSaved
        front={card.front}
        back={card.back}
        onDesigns={home}
        onEditAgain={
          card.rowId ? () => void editSaved({ id: card.rowId!, source: 'template', front_url: card.front, back_url: card.back }) : undefined
        }
      />
    )
  } else if (view.kind === 'template') {
    const id = view.resume?.templateId ?? view.templateId
    body = (
      <div className="max-w-6xl">
        {back}
        <h1 className={s.h1}>{(id && SVG_TEMPLATE_NAMES[id]) || 'Older design'}</h1>
        <p className={s.intro}>One of our first designs. Change the words and colours, and add your logo.</p>
        <div className="mt-6">
          <SvgTemplateEditor
            initialTemplateId={view.resume ? undefined : view.templateId}
            prefill={olderPrefill(details)}
            onUseUpload={() => guard(() => setView({ kind: 'upload', start: null }))}
            onAddBack={() => guard(() => setView({ kind: 'upload', start: null }))}
            onBackToOptions={home}
            onDirtyChange={setDirty}
            guard={guard}
            resume={view.resume ?? null}
          />
        </div>
      </div>
    )
  } else if (view.kind === 'upload') {
    body = (
      <div className="max-w-6xl">
        {back}
        <h1 className={s.h1}>Upload your own design</h1>
        <p className={s.intro}>Already have a postcard design? Add it here.</p>
        <UploadCustomDesign
          key={view.start ? view.start.front : 'active'}
          start={view.start}
          onBackToOptions={() => guard(home)}
          onDirtyChange={setDirty}
        />
      </div>
    )
  } else if (view.kind === 'request') {
    body = (
      <>
        {back}
        <h1 className={s.h1}>We&apos;ll design it for you</h1>
        <p className={s.intro}>
          For a one-off £75 fee, our designer makes your postcard for you from your logo, colours and a few notes. The
          finished card is added to your account, ready to send.
        </p>
        <CustomDesignBrief defaultBusinessName={details.biz} />
      </>
    )
  } else {
    body = (
      <DesignsHome
        details={details}
        onDetailsChange={changeDetails}
        designs={data.designs}
        activeFront={data.activeFront}
        activeBack={data.activeBack}
        onOpenCard={(designId) => setView({ kind: 'card', start: { designId } })}
        onOpenOld={(templateId) => setView({ kind: 'template', templateId })}
        onUpload={() => setView({ kind: 'upload', start: null })}
        onRequest={() => setView({ kind: 'request' })}
        onEditSaved={(d) => void editSaved(d)}
        onActiveChange={(front, backUrl) => setData({ ...data, activeFront: front, activeBack: backUrl })}
        onRemoved={(id) => setData({ ...data, designs: data.designs.filter((d) => d.id !== id) })}
      />
    )
  }

  return (
    <div className={chrome.page} style={{ overflowX: 'clip' }}>
      {opening && (
        <div role="status" className="fixed inset-x-0 top-0 z-50 flex justify-center p-3">
          <span className="flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm text-paper-hi">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Opening your card…
          </span>
        </div>
      )}
      {body}
    </div>
  )
}
