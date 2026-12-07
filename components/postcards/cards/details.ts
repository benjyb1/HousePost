// The details every new card starts with: business, name, area, phone and
// website. Name and business come from sign-up (the profile). There's no
// profile column for the rest, and the database is out of bounds for this
// work, so the strip's edits are kept in this browser, per account, and each
// saved card carries its own copy in its sidecar. Nothing here writes back to
// the profile: changing the business name on a card never renames the account.

import type { TemplateValues } from '../svg-templates'

export interface CardDetails {
  biz: string
  name: string
  area: string
  phone: string
  web: string
}

export const DETAIL_KEYS = ['biz', 'name', 'area', 'phone', 'web'] as const

/** Longest each detail can be, matching the editor's fields. */
export const DETAIL_MAX: Record<keyof CardDetails, number> = { biz: 40, name: 40, area: 30, phone: 20, web: 40 }

const storeKey = (userId: string) => `hp-card-details:${userId}`

export function detailsFromProfile(profile: { full_name?: unknown; company_name?: unknown } | null | undefined): CardDetails {
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  return {
    biz: str(profile?.company_name, DETAIL_MAX.biz),
    name: str(profile?.full_name, DETAIL_MAX.name),
    area: '',
    phone: '',
    web: '',
  }
}

/** What this browser remembers for the account, if anything. */
export function readStoredDetails(userId: string): Partial<CardDetails> {
  try {
    const raw = window.localStorage.getItem(storeKey(userId))
    if (!raw) return {}
    const obj = JSON.parse(raw) as Record<string, unknown>
    const out: Partial<CardDetails> = {}
    for (const k of DETAIL_KEYS) {
      if (typeof obj[k] === 'string') out[k] = (obj[k] as string).slice(0, DETAIL_MAX[k])
    }
    return out
  } catch {
    return {}
  }
}

export function storeDetails(userId: string, details: CardDetails): void {
  try {
    window.localStorage.setItem(storeKey(userId), JSON.stringify(details))
  } catch {
    /* private mode or full storage: the details just won't be remembered */
  }
}

/** The words an older template opens with: its own, with the user's details where they have them. */
export function olderPrefill(details: CardDetails): Partial<TemplateValues> {
  const out: Partial<TemplateValues> = {}
  if (details.biz) out.businessName = details.biz
  if (details.phone) out.phone = details.phone
  if (details.web) out.website = details.web
  if (details.area) out.areaServed = details.area
  return out
}
