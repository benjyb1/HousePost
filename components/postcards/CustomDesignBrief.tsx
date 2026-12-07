'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Plus, X, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import s from './cards/cards.module.css'

// Assets go straight from the browser into this PRIVATE bucket (per-user-folder
// RLS), never through our API: Vercel caps a function's request body at 4.5MB,
// which a brief with a couple of logos in it blew straight past.
const ASSET_BUCKET = 'design-request-assets'

const CUSTOM_DESIGN_FEE = '£75'
const MAX_FILES = 10
const MAX_FILE_MB = 15
const ACCEPTED = 'image/png,image/jpeg,image/webp,image/svg+xml,application/pdf'

/**
 * "Request custom design (£75)" — the customer sends us their brand and a brief
 * and we design a professional postcard for them. This form describes the
 * service and benefit only; it never says HOW the design is produced.
 *
 * On submit the parent-visible outcome is: a one-off £75 charge to the saved
 * card, the brief + uploaded assets stored, and the team notified. A declined
 * card is surfaced here and nothing is recorded as a paid request.
 */
export function CustomDesignBrief({ defaultBusinessName = '' }: { defaultBusinessName?: string } = {}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [businessName, setBusinessName] = useState(defaultBusinessName)
  const [colourScheme, setColourScheme] = useState('')
  const [text, setText] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  function addFiles(list: FileList | null) {
    if (!list) return
    const incoming = Array.from(list)
    const tooBig = incoming.find((f) => f.size > MAX_FILE_MB * 1024 * 1024)
    if (tooBig) {
      toast.error(`“${tooBig.name}” is over ${MAX_FILE_MB}MB. Please upload a smaller file.`)
      return
    }
    setFiles((prev) => {
      const merged = [...prev, ...incoming]
      if (merged.length > MAX_FILES) {
        toast.error(`You can attach up to ${MAX_FILES} files.`)
        return merged.slice(0, MAX_FILES)
      }
      return merged
    })
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!businessName.trim()) {
      toast.error('Please add your business name.')
      return
    }
    if (!notes.trim() && !text.trim() && files.length === 0) {
      toast.error('Add a few notes, some text, or an asset so our designer has something to work from.')
      return
    }

    setSubmitting(true)
    try {
      // 1. Upload the assets directly to storage, into this user's own folder.
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Please sign in again and retry.')
      const uploadId = crypto.randomUUID()
      const assets: { path: string; name: string; type: string; size: number }[] = []
      for (const f of files) {
        const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'file'
        const path = `${user.id}/design-requests/${uploadId}/${safe}`
        const { error: uploadError } = await supabase.storage
          .from(ASSET_BUCKET)
          .upload(path, f, { upsert: true, contentType: f.type })
        if (uploadError) throw new Error(`Could not upload “${f.name}”: ${uploadError.message}`)
        assets.push({ path, name: f.name, type: f.type, size: f.size })
      }

      // 2. Send the brief (with the asset paths) — the fee is charged here.
      const res = await fetch('/api/postcards/design-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: businessName.trim(),
          colourScheme: colourScheme.trim(),
          text: text.trim(),
          notes: notes.trim(),
          assets,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error ?? 'Something went wrong. Please try again.')
      }
      setDone(true)
      if (data.warning) toast.warning(data.warning, { duration: Infinity })
      else toast.success(data.duplicate ? 'We already have this brief. No second charge was taken.' : 'Design request received')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit your request')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className={s.rq}>
        <h2 className={`${s.h2} flex items-center gap-2`}>
          <Check className="h-5 w-5 text-navy" aria-hidden="true" />
          Your request is in
        </h2>
        <p className={s.intro}>
          Thanks, we&apos;ve received your brief and taken the {CUSTOM_DESIGN_FEE} design fee. Our team will get
          started and be in touch about your postcard. Once your design is ready it&apos;ll be added to your account,
          and you can send it just like any other postcard.
        </p>
      </div>
    )
  }

  // One column: it's a short form, and reads fastest that way on a phone.
  return (
    <form onSubmit={handleSubmit} className={s.rq}>
      <label className={s.fld}>
        <span className={s.fldLabel}>Business name</span>
        <input
          className={s.input}
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          autoComplete="organization"
          required
        />
      </label>

      <label className={s.fld}>
        <span className={s.fldLabel}>Colours or style you like</span>
        <input
          className={s.input}
          value={colourScheme}
          onChange={(e) => setColourScheme(e.target.value)}
          placeholder="Dark green and cream, like our van"
        />
      </label>

      <label className={s.fld}>
        <span className={s.fldLabel}>What should the card say?</span>
        <textarea
          className={s.input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Anything you want on the front and the back"
        />
      </label>

      <label className={s.fld}>
        <span className={s.fldLabel}>Anything else we should know?</span>
        <textarea className={s.input} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </label>

      <div className={s.fld}>
        <span className={s.fldLabel}>Logo and photos</span>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <div className={s.files}>
          <button type="button" className={`${s.btnG} ${s.sm}`} onClick={() => fileInputRef.current?.click()}>
            <Plus aria-hidden="true" />
            Add files
          </button>
          <span className={s.note}>
            {files.length > 0 && `${files.length} file${files.length > 1 ? 's' : ''} added. `}
            Up to {MAX_FILES} files, {MAX_FILE_MB}MB each.
          </span>
        </div>
        {files.length > 0 && (
          <ul className={s.fileList}>
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`}>
                <span>{f.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="shrink-0 rounded-[3px] p-1 text-ink-2 hover:bg-linen hover:text-ink"
                  aria-label={`Remove ${f.name}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className={s.note}>
        Sending this charges a one-off <strong className="font-semibold text-ink">{CUSTOM_DESIGN_FEE}</strong> design
        fee to the card saved in Account.
      </p>

      <div>
        <button type="submit" className={s.btn} disabled={submitting}>
          {submitting ? 'Sending…' : `Send brief and pay ${CUSTOM_DESIGN_FEE}`}
        </button>
      </div>
    </form>
  )
}
