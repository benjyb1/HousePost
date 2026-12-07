'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/*
  Makes moving between Home, Designs, Tracking and Account quick.

  1. Next keeps each page you've seen (and each one fetched ahead) in memory for
     five minutes (experimental.staleTimes in next.config.ts), so going back to
     a tab shows it straight away instead of waiting on the server.
  2. A moment after the first page loads, the other three tabs are fetched in
     the background, so even the first visit to each is instant.
  3. A tab shown from memory that is over a minute old is quietly refreshed
     once it's on screen, so it never stays out of date.

  Anything you change (a new design, a send, your details) still calls
  router.refresh() where it happens, which throws the remembered pages away.
*/
const TABS = ['/dashboard', '/postcards/design', '/postcards', '/account']
const KEEP_MS = 5 * 60_000 // must match staleTimes in next.config.ts
const FRESH_MS = 60_000
/** When each page was last fetched in this browser tab. */
const fetchedAt = new Map<string, number>()

function whenIdle(fn: () => void) {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 3000 })
  else window.setTimeout(fn, 1200)
}

export function QuickTabs() {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const warmed = useRef(false)

  useEffect(() => {
    const now = Date.now()
    const last = fetchedAt.get(pathname)
    const age = last == null ? Infinity : now - last
    fetchedAt.set(pathname, now)
    // Shown from memory and getting old: update it in place.
    const refreshed = age > FRESH_MS && age < KEEP_MS
    if (refreshed) router.refresh()

    // Fetch the other tabs ahead (again after a refresh, which clears them).
    if (warmed.current && !refreshed) return
    warmed.current = true
    whenIdle(() => {
      for (const tab of TABS) {
        if (tab === pathname) continue
        const t = fetchedAt.get(tab)
        if (t != null && Date.now() - t < FRESH_MS && !refreshed) continue
        router.prefetch(tab)
        fetchedAt.set(tab, Date.now())
      }
    })
  }, [pathname, router])

  return null
}
