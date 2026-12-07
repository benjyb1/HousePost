'use client'

/*
  The Design panel. Shown only on preview links and local dev (app/layout.tsx
  decides), never on housepost.co.uk.

  Anyone with a preview link can pick a theme from themes/, change colours,
  fonts, corners and heading weight, look at it on a phone-sized screen, and
  copy a link that opens the preview with the same look. Changes live in this
  browser only (localStorage); nothing is saved to the site.

  The panel's own styling is deliberately fixed (not themed) so it stays
  readable whatever colours someone picks.
*/

import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import { LIVE_THEME, THEMES, getTheme } from '@/themes'
import { COLOUR_TOKENS, type ColourToken, type Theme } from '@/themes/types'
import {
  decodeLook,
  diffLook,
  encodeLook,
  googleFontUrl,
  isColour,
  isPlain,
  resolveTheme,
  themeCss,
  themeFonts,
  type Look,
} from '@/themes/compile'
import s from './design-panel.module.css'

export const LOOK_KEY = 'hp-look'

const MAIN: [ColourToken, string][] = [
  ['paper', 'Page background'],
  ['paper-hi', 'Cards and boxes'],
  ['ink', 'Text'],
  ['ink-2', 'Quieter text'],
  ['line', 'Lines and borders'],
  ['navy', 'Main colour (buttons, header)'],
  ['orange', 'Targeted homes'],
  ['logo', 'Logo'],
]

const MORE_LABELS: Partial<Record<ColourToken, string>> = {
  'paper-soft': 'Light hover',
  'paper-mid': 'Tabs and hover',
  linen: 'Linen panels',
  oat: 'Oat panels',
  'oat-deep': 'Pressed tabs, handles',
  'line-2': 'Stronger lines, input edges',
  'line-3': 'Darkest lines',
  'ink-3': 'Faint text',
  muted: 'Grey text',
  error: 'Error text',
  'navy-hi': 'Main colour, hover',
  'navy-tint': 'Main colour, pale tint',
  'navy-ink': 'Text on the pale tint',
  'on-navy-2': 'Second text on dark sections',
  band: 'Dark sections (hero, pricing)',
  'on-band': 'Text on dark sections',
  'orange-deep': 'Targeted, darker edge',
  'orange-tint': 'Targeted, pale tint',
  'button-off': 'Disabled buttons',
  'track-0': 'Tracking bar, step 1',
  'track-1': 'Tracking bar, step 2',
  'track-2': 'Tracking bar, step 3',
  'map-ground': 'Map: ground',
  'map-block': 'Map: blocks',
  'map-building': 'Map: buildings',
  'map-park': 'Map: parks',
  'map-tree': 'Map: trees',
  'map-road': 'Map: road',
  'map-road-edge': 'Map: road edge',
  'map-house': 'Map: houses',
  shelf: 'Homepage shelf',
  'shelf-edge': 'Homepage shelf, front edge',
}

// Google Fonts that suit the brief (clean, a bit editorial). "Other" takes any family name.
const FONTS = [
  'Hanken Grotesk',
  'Inter Tight',
  'DM Sans',
  'Manrope',
  'Figtree',
  'Instrument Sans',
  'Work Sans',
  'Libre Franklin',
  'IBM Plex Sans',
  'Space Grotesk',
  'Outfit',
  'Fraunces',
  'Newsreader',
  'Playfair Display',
  'Cormorant Garamond',
  'Libre Caslon Text',
  'Instrument Serif',
  'DM Serif Display',
]

const WEIGHTS: [number, string][] = [
  [400, 'Regular'],
  [500, 'Medium'],
  [600, 'Semibold'],
  [700, 'Bold'],
]

type Stored = { look: Look; css: string; fonts: string[] }

/** Puts a look on the page, or takes it off when `theme` is null. */
function paint(theme: Theme | null) {
  document.getElementById('hp-look')?.remove()
  document.querySelectorAll('link[data-hp-look]').forEach((n) => n.remove())
  if (!theme) return { css: '', fonts: [] as string[] }
  const css = themeCss(theme)
  const style = document.createElement('style')
  style.id = 'hp-look'
  style.textContent = css
  document.head.appendChild(style)
  const fonts: string[] = []
  for (const family of themeFonts(theme)) {
    const url = googleFontUrl(family)
    if (!url) continue
    fonts.push(url)
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = url
    link.dataset.hpLook = '1'
    // Fonts without all four weights make Google refuse the request; ask again plainly.
    link.onerror = () => {
      const plain = googleFontUrl(family, false)
      if (plain && link.href !== plain) link.href = plain
    }
    document.head.appendChild(link)
  }
  return { css, fonts }
}

function readStored(): Stored | null {
  try {
    const raw = localStorage.getItem(LOOK_KEY)
    return raw ? (JSON.parse(raw) as Stored) : null
  } catch {
    return null
  }
}

const ids = THEMES.map((t) => t.id)
const live = getTheme(LIVE_THEME) ?? THEMES[0]

export function DesignPanel() {
  const pathname = usePathname()
  const [inFrame, setInFrame] = useState(false)
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState(false)
  const [look, setLook] = useState<Look>({ from: live.id })
  const [note, setNote] = useState('')

  const base = getTheme(look.from) ?? live
  const theme = useMemo(() => resolveTheme(base, look), [base, look])
  const untouched = look.from === live.id && isPlain(look)

  // Start-up: a ?look= link wins, then whatever this browser had last. Reading
  // the URL and localStorage once on mount is what this effect is for.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const framed = window.self !== window.top
    setInFrame(framed)
    const param = new URLSearchParams(window.location.search).get('look')
    const fromLink = param ? decodeLook(param, ids) : null
    const start = fromLink ?? readStored()?.look ?? null
    if (start && ids.includes(start.from)) setLook(start)
    setReady(true)
    if (framed) {
      // The phone view is a frame of the same page: follow the panel's changes.
      const onStorage = (e: StorageEvent) => {
        if (e.key !== LOOK_KEY) return
        const next = readStored()
        setLook(next?.look ?? { from: live.id })
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    }
  }, [])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Paint and remember the look whenever it changes (and after page changes).
  useEffect(() => {
    if (!ready) return
    if (untouched) {
      paint(null)
      if (!inFrame) localStorage.removeItem(LOOK_KEY)
      return
    }
    const { css, fonts } = paint(theme)
    if (!inFrame) localStorage.setItem(LOOK_KEY, JSON.stringify({ look: diffLook(base, theme), css, fonts } satisfies Stored))
  }, [ready, theme, base, untouched, inFrame, pathname])

  const flash = useCallback((text: string) => {
    setNote(text)
    window.setTimeout(() => setNote(''), 2200)
  }, [])

  const shareUrl = () => {
    const url = new URL(window.location.href)
    url.searchParams.set('look', encodeLook(diffLook(base, theme)))
    return url.toString()
  }

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      flash(done)
    } catch {
      window.prompt('Copy this:', text)
    }
  }

  const forClaude = () => {
    const changed: Partial<Record<ColourToken, string>> = {}
    for (const k of COLOUR_TOKENS) if (theme.colours[k] !== base.colours[k]) changed[k] = theme.colours[k]
    const parts = {
      id: 'my-new-look',
      name: 'My new look',
      colours: { ...base.colours, ...changed },
      fonts: theme.fonts,
      shape: theme.shape,
      ...(base.tints ? { tints: base.tints } : {}),
      ...(base.dark ? { dark: true } : {}),
    }
    return [
      `Please save this look as a new theme in the Housepost repo, following the try-a-design skill:`,
      `add a file in themes/ (copy themes/${base.id}.ts as the pattern), give it a proper id and name,`,
      `add it to THEMES in themes/index.ts, and open a pull request with the preview link.`,
      `Don't change LIVE_THEME.`,
      ``,
      `It starts from "${base.name}". The look:`,
      JSON.stringify(parts, null, 2),
      ``,
      `Link to see it: ${shareUrl()}`,
    ].join('\n')
  }

  const setColour = (k: ColourToken, v: string) =>
    setLook((l) => ({ ...l, colours: { ...l.colours, [k]: v } }))
  const setFont = (which: 'body' | 'headings', v: string) =>
    setLook((l) => ({ ...l, fonts: { ...l.fonts, [which]: v } }))
  const setShape = (k: 'corners' | 'headingWeight', v: number) =>
    setLook((l) => ({ ...l, shape: { ...l.shape, [k]: v } }))

  if (!ready || inFrame) return null

  return (
    <>
      {!open && (
        <button type="button" className={s.launcher} onClick={() => setOpen(true)}>
          Design{untouched ? '' : ' •'}
        </button>
      )}

      {open && (
        <aside className={s.panel} aria-label="Design panel">
          <header className={s.head}>
            <strong>Design</strong>
            <button type="button" className={s.close} onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </header>
          <p className={s.small}>
            Only on preview links, and only in this browser. The live site doesn&rsquo;t change.
          </p>

          <section className={s.group}>
            <h3>Start from</h3>
            <div className={s.themes}>
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={s.theme}
                  aria-pressed={look.from === t.id}
                  title={t.note}
                  onClick={() => setLook({ from: t.id })}
                >
                  {t.name}
                  {t.id === live.id ? <em> (live)</em> : null}
                </button>
              ))}
            </div>
          </section>

          <section className={s.group}>
            <h3>Colours</h3>
            {MAIN.map(([k, label]) => (
              <ColourRow key={k} label={label} value={theme.colours[k] ?? ''} onChange={(v) => setColour(k, v)} />
            ))}
            <details className={s.more}>
              <summary>All colours</summary>
              {COLOUR_TOKENS.filter((k) => !MAIN.some(([m]) => m === k)).map((k) => (
                <ColourRow
                  key={k}
                  label={MORE_LABELS[k] ?? k}
                  value={theme.colours[k] ?? ''}
                  onChange={(v) => setColour(k, v)}
                />
              ))}
            </details>
            <p className={s.small}>Maps pick up colour changes when you reload the page.</p>
          </section>

          <section className={s.group}>
            <h3>Fonts</h3>
            <FontRow label="Text" value={theme.fonts?.body ?? ''} onChange={(v) => setFont('body', v)} />
            <FontRow label="Headings" value={theme.fonts?.headings ?? ''} onChange={(v) => setFont('headings', v)} />
          </section>

          <section className={s.group}>
            <h3>Shape</h3>
            <label className={s.row}>
              <span>Corners</span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.25}
                value={theme.shape?.corners ?? 1}
                onChange={(e) => setShape('corners', Number(e.target.value))}
              />
              <output>{cornerName(theme.shape?.corners ?? 1)}</output>
            </label>
            <label className={s.row}>
              <span>Heading weight</span>
              <select
                value={theme.shape?.headingWeight ?? 600}
                onChange={(e) => setShape('headingWeight', Number(e.target.value))}
              >
                {WEIGHTS.map(([w, name]) => (
                  <option key={w} value={w}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <div className={s.actions}>
            <button type="button" className={s.primary} onClick={() => copy(shareUrl(), 'Link copied. Send it to Benjy.')}>
              Copy link to this look
            </button>
            <button type="button" onClick={() => copy(forClaude(), 'Copied. Paste it to your Claude.')}>
              Copy for my Claude
            </button>
            <button type="button" onClick={() => setPhone(true)}>
              Phone view
            </button>
            <button type="button" onClick={() => setLook({ from: live.id })} disabled={untouched}>
              Back to the live look
            </button>
          </div>
          <p className={s.note} role="status">
            {note}
          </p>
        </aside>
      )}

      {phone && (
        <div className={s.phoneBackdrop} onClick={() => setPhone(false)}>
          <div className={s.phone} onClick={(e) => e.stopPropagation()}>
            <iframe title="Phone view" src={pathname} className={s.phoneFrame} />
          </div>
          <button type="button" className={s.phoneClose} onClick={() => setPhone(false)}>
            Close phone view
          </button>
        </div>
      )}
    </>
  )
}

function cornerName(n: number) {
  if (n === 0) return 'Square'
  if (n < 1) return 'Sharper'
  if (n === 1) return 'As Paper'
  if (n <= 2) return 'Softer'
  return 'Very round'
}

function ColourRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  // The text box follows outside changes (a new theme picked) but keeps half-typed values.
  const [text, setText] = useState(value)
  const [shown, setShown] = useState(value)
  if (value !== shown) {
    setShown(value)
    setText(value)
  }
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'
  return (
    <label className={s.row}>
      <span>{label}</span>
      <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} />
      <input
        className={s.hex}
        value={text}
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value)
          if (isColour(e.target.value)) onChange(e.target.value.trim())
        }}
        aria-label={`${label} value`}
      />
    </label>
  )
}

function FontRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const known = FONTS.includes(value)
  const [other, setOther] = useState(!known)
  const [text, setText] = useState(known ? '' : value)
  return (
    <div className={s.fontRow}>
      <label className={s.row}>
        <span>{label}</span>
        <select
          value={other ? '__other' : value}
          onChange={(e) => {
            if (e.target.value === '__other') return setOther(true)
            setOther(false)
            onChange(e.target.value)
          }}
        >
          {FONTS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
          <option value="__other">Another Google font…</option>
        </select>
      </label>
      {other && (
        <input
          className={s.fontInput}
          placeholder="Font name from fonts.google.com"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text.trim() && onChange(text.trim())}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && onChange(text.trim())}
        />
      )}
    </div>
  )
}
