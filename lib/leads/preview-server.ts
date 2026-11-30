import type { SupabaseClient } from '@supabase/supabase-js'
import { parseFrozenPreview, resolvePreview, type PreviewPrefs, type PreviewRow } from './preview'

export function prefsFromProfile(profile: {
  search_radius_miles?: unknown
  min_price?: unknown
  max_price?: unknown
  property_types?: unknown
} | null | undefined): PreviewPrefs {
  return {
    radius: (profile?.search_radius_miles as number | null) ?? 10,
    min: (profile?.min_price as number | null) ?? null,
    max: (profile?.max_price as number | null) ?? null,
    types: (profile?.property_types as string[] | null) ?? ['D', 'S', 'T', 'F', 'O'],
  }
}

/** Where each user's open five for the month are kept (see resolvePreview). */
const frozenKey = (userId: string) => `preview-open:${userId}`

/**
 * The ids of the homes a non-subscriber may see in full (see pickPreviewIds
 * and resolvePreview). Reads unsent homes, archived ones included, newest
 * first. The open five always come from the top of that order, so two pages
 * are plenty. Throws if the homes or the saved five can't be read, so callers
 * fail closed.
 */
export async function loadPreviewIds(admin: SupabaseClient, userId: string, prefs: PreviewPrefs): Promise<Set<string>> {
  const PAGE = 1000
  const page = (from: number) =>
    admin
      .from('leads')
      .select('id, address_line, postcode, price, property_type, distance_miles, lead_month, is_custom')
      .eq('user_id', userId)
      .is('postcard_job_id', null)
      .order('lead_month', { ascending: false })
      .order('distance_miles', { ascending: true })
      .order('id')
      .range(from, from + PAGE - 1)

  const [results, frozenRead] = await Promise.all([
    Promise.all([page(0), page(PAGE)]),
    admin.from('ops_state').select('value').eq('key', frozenKey(userId)).maybeSingle(),
  ])
  if (frozenRead.error) throw new Error(`Could not read the saved preview homes: ${frozenRead.error.message}`)
  const rows: PreviewRow[] = []
  for (const { data, error } of results) {
    if (error) throw new Error(`Could not read homes for the preview: ${error.message}`)
    for (const r of data ?? []) {
      rows.push({
        id: r.id as string,
        addressLine: (r.address_line as string) ?? '',
        postcode: (r.postcode as string | null) ?? '',
        price: (r.price as number | null) ?? null,
        propertyType: (r.property_type as string | null) ?? null,
        distance: (r.distance_miles as number | null) ?? null,
        month: r.lead_month as string,
        custom: !!r.is_custom,
      })
    }
  }
  const { open, save } = resolvePreview(rows, prefs, parseFrozenPreview(frozenRead.data?.value))
  if (save) {
    const { error } = await admin
      .from('ops_state')
      .upsert({ key: frozenKey(userId), value: save, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    // Still show this five; the next load picks the same ones unless the
    // filters change before a save works.
    if (error) console.error(`Could not save the preview homes for ${userId}:`, error.message)
  }
  return open
}
