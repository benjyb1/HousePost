import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Reads and writes homes with the service-role client, scoped to the user by
// user_id. Signed-in users can't always see their own homes through RLS
// (before subscribing they see only the five open ones; see
// supabase/migrations/20261130000000_leads_read_subscribers_only.sql), and an update or delete
// through their own login would silently skip the rows they can't see.

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json()
  const selected = Boolean(body.selected)

  const { error } = await createAdminClient()
    .from('leads')
    .update({ selected_for_dispatch: selected })
    .eq('id', id)
    .eq('user_id', user.id) // the only guard: the admin client skips RLS

  if (error) {
    console.error('[leads/select]', error)
    return NextResponse.json({ error: 'Could not update that home just now. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
