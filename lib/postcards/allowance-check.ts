// Spotting a customer who has paid for cards that should have been free.
//
// The first INCLUDED_POSTCARDS_PER_MONTH cards of a period are free. If a free
// card is later cancelled or fails, the allowance count drops by one but no
// paid card already charged that period becomes free, so the customer can end
// up paying £1.50 for a card that should have been included. Benjy chose (30
// Nov 2026) not to refund these automatically yet, but to be told whenever it
// happens so it can be put right by hand.

import type { SupabaseClient } from '@supabase/supabase-js'
import { INCLUDED_POSTCARDS_PER_MONTH, POSTCARD_OVERAGE_PENCE } from '@/types/profile'

/** Cards that are going out or have gone: not cancelled, failed or mid-order. */
const LIVE_STATUSES = ['held', 'dispatching', 'dispatched']

/**
 * How many of this period's paid cards would have been free, given the free
 * and paid cards still live. With 5 included: 4 free + 3 paid live means one
 * paid card should have been free.
 */
export function overchargedCards(liveFree: number, livePaid: number, included = INCLUDED_POSTCARDS_PER_MONTH): number {
  return Math.max(0, Math.min(livePaid, included - liveFree))
}

export type Overcharge = {
  cards: number
  pence: number
  liveFree: number
  livePaid: number
  since: string
  paymentIntents: string[]
}

/**
 * Check one customer's current period. Returns null when nothing is owed, or
 * when it can't tell (a failed read is logged, never thrown: this is a
 * warning for a person, and must not break the cancel or the release run).
 */
export async function findOvercharge(admin: SupabaseClient, userId: string): Promise<Overcharge | null> {
  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('current_period_start')
    .eq('id', userId)
    .maybeSingle()
  if (profileErr) {
    console.error(`Allowance check: could not read profile ${userId}:`, profileErr.message)
    return null
  }
  const since =
    (profile?.current_period_start as string | null) ?? new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString()

  const { data: jobs, error } = await admin
    .from('postcard_jobs')
    .select('was_included_in_subscription, stripe_payment_intent_id')
    .eq('user_id', userId)
    .gte('created_at', since)
    .in('status', LIVE_STATUSES)
  if (error) {
    console.error(`Allowance check: could not read cards for ${userId}:`, error.message)
    return null
  }

  const rows = jobs ?? []
  const liveFree = rows.filter((j) => j.was_included_in_subscription === true).length
  const paid = rows.filter((j) => j.was_included_in_subscription === false)
  const cards = overchargedCards(liveFree, paid.length)
  if (cards === 0) return null
  const paymentIntents = [...new Set(paid.map((j) => j.stripe_payment_intent_id as string | null).filter((p): p is string => !!p))]
  return { cards, pence: cards * POSTCARD_OVERAGE_PENCE, liveFree, livePaid: paid.length, since, paymentIntents }
}

/** The admin email for an Overcharge. */
export function overchargeAlert(userId: string, o: Overcharge, cause: string): { subject: string; html: string } {
  const pounds = `£${(o.pence / 100).toFixed(2)}`
  return {
    subject: `[Housepost] A customer may have paid ${pounds} for cards that should have been free`,
    html: `<p>${cause} for user <strong>${userId}</strong>. Since ${o.since.slice(0, 10)} they have
      ${o.liveFree} free and ${o.livePaid} paid card(s) going out, so ${o.cards} of the paid card(s)
      (${pounds}) should have been free.</p>
      <p>Nothing has been refunded automatically. To put it right, refund ${pounds} by hand in Stripe against
      one of these PaymentIntents:</p><pre>${o.paymentIntents.join('\n') || '(none recorded)'}</pre>`,
  }
}
