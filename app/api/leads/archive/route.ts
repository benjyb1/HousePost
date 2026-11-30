import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Reads and writes homes with the service-role client, scoped to the user by
// user_id. Signed-in users can't always see their own homes through RLS
// (before subscribing they see only the five open ones; see
// supabase/migrations/20261130000000_leads_read_subscribers_only.sql), and an update or delete
// through their own login would silently skip the rows they can't see.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const ids = Array.isArray(body?.ids)
    ? (body.ids as unknown[]).filter((id): id is string => typeof id === 'string' && UUID.test(id))
    : []
  if (ids.length === 0) {
    return NextResponse.json({ error: 'ids array required' }, { status: 400 })
  }

  const { error, count } = await createAdminClient()
    .from('leads')
    .update({ archived_at: new Date().toISOString() }, { count: 'exact' })
    .in('id', ids)
    .eq('user_id', user.id)

  if (error) {
    console.error('[leads/archive]', error)
    return NextResponse.json({ error: 'Could not archive those homes just now. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({ archived: count })
}
