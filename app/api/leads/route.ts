import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { latestBatchMonth } from '@/lib/leads/batch-month'
import { isAddressSuppressed } from '@/lib/leads/suppression'
import { hasFullAccess } from '@/lib/leads/preview'
import { loadPreviewIds, prefsFromProfile } from '@/lib/leads/preview-server'

// Reads and writes homes with the service-role client, scoped to the user by
// user_id. Signed-in users can't always see their own homes through RLS
// (before subscribing they see only the five open ones; see
// supabase/migrations/20261130000000_leads_read_subscribers_only.sql), and an update or delete
// through their own login would silently skip the rows they can't see.
export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const archived = searchParams.get('archived') === 'true'
  const admin = createAdminClient()

  // The database hands back at most 1,000 rows per request, so read in pages
  // (with id as a tie-break, so no row is skipped or repeated between pages).
  const PAGE = 1000
  const MAX_PAGES = 20
  const page = (from: number) => {
    let q = admin.from('leads').select('*').eq('user_id', user.id)
    q = archived
      ? q.not('archived_at', 'is', null).order('archived_at', { ascending: false })
      : q.is('archived_at', null).order('lead_month', { ascending: false }).order('distance_miles', { ascending: true })
    return q.order('id').range(from, from + PAGE - 1)
  }
  const readAll = async () => {
    const all: Record<string, unknown>[] = []
    for (let i = 0; i < MAX_PAGES; i++) {
      const { data, error } = await page(i * PAGE)
      if (error) return { data: null, error }
      all.push(...(data ?? []))
      if ((data ?? []).length < PAGE) break
    }
    return { data: all, error: null }
  }

  const [{ data, error }, { data: profile, error: profileError }] = await Promise.all([
    readAll(),
    supabase
      .from('profiles')
      .select('subscription_status, search_radius_miles, min_price, max_price, property_types')
      .eq('id', user.id)
      .single(),
  ])

  if (error || profileError) {
    console.error('[GET /api/leads]', error ?? profileError)
    return NextResponse.json({ error: 'Could not load your homes just now. Please try again.' }, { status: 500 })
  }

  if (hasFullAccess(profile?.subscription_status as string | null)) {
    return NextResponse.json({ leads: data })
  }

  // Before subscribing: only the five open homes (see lib/leads/preview), homes
  // added by hand, and anything already sent, which the user has seen.
  let open: Set<string>
  try {
    open = await loadPreviewIds(admin, user.id, prefsFromProfile(profile))
  } catch (err) {
    console.error('[GET /api/leads] preview homes:', err)
    return NextResponse.json({ error: 'Could not load your homes just now. Please try again.' }, { status: 500 })
  }
  const allowed = (data ?? []).filter((l) => open.has(l.id as string) || l.is_custom || l.postcard_job_id)
  return NextResponse.json({ leads: allowed })
}

// POST: create a custom lead (manual address)
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { addressLine, postcode } = body as { addressLine: string; postcode: string }

  if (!addressLine?.trim() || !postcode?.trim()) {
    return NextResponse.json({ error: 'Address and postcode are required' }, { status: 400 })
  }

  // Do-not-contact screening: a hand-typed custom address must be checked against
  // the suppression list too, otherwise the opt-out is trivially bypassed. Uses
  // the admin client (suppression_list denies all ordinary roles). Fails CLOSED —
  // a transient read error refuses the add rather than letting it through.
  try {
    const suppressed = await isAddressSuppressed(
      createAdminClient(),
      addressLine.trim(),
      postcode.trim()
    )
    if (suppressed) {
      return NextResponse.json(
        { error: 'This address is on our do-not-contact list and can’t be added.' },
        { status: 422 }
      )
    }
  } catch (err) {
    console.error('Suppression screen failed for custom lead:', err)
    return NextResponse.json(
      { error: 'We could not verify the do-not-contact list just now. Please try again shortly.' },
      { status: 503 }
    )
  }

  // Join the user's newest batch so the lead lands in "New leads" alongside
  // what's already there. Only the monthly drop starts a new batch.
  let leadMonth: string
  try {
    leadMonth = await latestBatchMonth(createAdminClient(), user.id)
  } catch (err) {
    console.error('Custom lead: could not read the latest batch:', err)
    return NextResponse.json({ error: 'Could not add the address just now. Please try again.' }, { status: 500 })
  }

  const { data, error } = await supabase.from('leads').insert({
    user_id: user.id,
    address_line: addressLine.trim().toUpperCase(),
    postcode: postcode.trim().toUpperCase(),
    lead_month: leadMonth,
    is_custom: true,
    is_new_build: false,
    selected_for_dispatch: false,
  }).select('*').single()

  if (error) {
    console.error('[POST /api/leads]', error)
    return NextResponse.json({ error: 'Could not add the address just now. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({ lead: data }, { status: 201 })
}
