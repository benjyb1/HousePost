import Stripe from 'stripe'
import { getStripe } from './client'
import { createAdminClient } from '@/lib/supabase/admin'

export async function constructStripeEvent(
  rawBody: string,
  signature: string
): Promise<Stripe.Event> {
  const stripe = getStripe()
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  )
}

/**
 * Map Stripe subscription status strings to our profile status.
 * Stripe and our DB use the same values, so this is a passthrough,
 * but kept explicit for safety.
 */
function mapStatus(stripeStatus: Stripe.Subscription.Status): string {
  return stripeStatus
}

type AdminClient = ReturnType<typeof createAdminClient>

export type ProfileMatch = {
  userId: string
  matchedBy: 'metadata' | 'customer' | 'email'
}

function customerIdOf(subscription: Stripe.Subscription): string | null {
  const customer = subscription.customer
  if (!customer) return null
  return typeof customer === 'string' ? customer : customer.id
}

// Escape LIKE wildcards so an address such as "a_b@x.com" only ever matches
// itself, never "axb@x.com".
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

async function fetchCustomerEmail(customerId: string): Promise<string | null> {
  const customer = await getStripe().customers.retrieve(customerId)
  if (!customer || customer.deleted) return null
  return customer.email ?? null
}

/**
 * Work out which profile a subscription belongs to.
 *
 * A subscription started from our checkout carries metadata.userId. One made
 * by hand in the Stripe dashboard (a tester, or a friendly customer on a
 * coupon) has no metadata, so we fall back to:
 *   1. the profile that already holds this Stripe customer id, then
 *   2. the one profile whose email matches the Stripe customer's email, and
 *      only when that login's email is confirmed.
 * Anything ambiguous matches nothing, so nobody can pick up someone else's
 * subscription. Lookup errors throw, so the route 500s and Stripe retries.
 */
export async function findProfileForSubscription(
  supabase: AdminClient,
  subscription: Stripe.Subscription,
  getCustomerEmail: (customerId: string) => Promise<string | null> = fetchCustomerEmail
): Promise<ProfileMatch | null> {
  const metadataUserId = subscription.metadata?.userId
  if (metadataUserId) return { userId: metadataUserId, matchedBy: 'metadata' }

  const customerId = customerIdOf(subscription)
  if (!customerId) return null

  // stripe_customer_id is UNIQUE, so this is zero or one row.
  const { data: byCustomer, error: customerErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .limit(1)
  if (customerErr) {
    throw new Error(`Profile lookup by customer ${customerId} failed: ${customerErr.message}`)
  }
  if (byCustomer && byCustomer.length === 1) {
    return { userId: byCustomer[0].id as string, matchedBy: 'customer' }
  }

  const email = (await getCustomerEmail(customerId))?.trim().toLowerCase()
  if (!email) return null

  const { data: byEmail, error: emailErr } = await supabase
    .from('profiles')
    .select('id, email')
    .ilike('email', escapeLike(email))
    .limit(2)
  if (emailErr) {
    throw new Error(`Profile lookup by email for customer ${customerId} failed: ${emailErr.message}`)
  }
  const exact = (byEmail ?? []).filter(
    (p) => ((p.email as string | null) ?? '').trim().toLowerCase() === email
  )
  if (exact.length !== 1) return null

  // Only a confirmed login with that same email may claim the subscription.
  const candidateId = exact[0].id as string
  const { data: auth, error: authErr } = await supabase.auth.admin.getUserById(candidateId)
  if (authErr) {
    if (authErr.status === 404) return null
    throw new Error(`Auth lookup for profile ${candidateId} failed: ${authErr.message}`)
  }
  const user = auth?.user
  if (!user?.email_confirmed_at) return null
  if ((user.email ?? '').trim().toLowerCase() !== email) return null

  return { userId: candidateId, matchedBy: 'email' }
}

async function fetchSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
  return getStripe().subscriptions.retrieve(subscriptionId)
}

/**
 * A subscription was created or changed. Stripe doesn't promise to deliver
 * events in order and retries failed ones for days, so the event's copy can be
 * stale: an old "active" arriving after a cancel, or an old "past_due" after
 * the customer paid. So we ask Stripe for the subscription as it is now and
 * record that.
 */
export async function handleSubscriptionUpdated(
  eventSubscription: Stripe.Subscription,
  getLatest: (subscriptionId: string) => Promise<Stripe.Subscription> = fetchSubscription
): Promise<void> {
  const subscription = await getLatest(eventSubscription.id)
  const supabase = createAdminClient()
  const match = await findProfileForSubscription(supabase, subscription)
  if (!match) {
    console.warn(
      `Subscription ${subscription.id} matched no profile: no userId metadata, no profile with its customer id, and no single confirmed profile with its email`
    )
    return
  }
  const { userId, matchedBy } = match
  if (matchedBy !== 'metadata') {
    console.info(`Subscription ${subscription.id} has no userId metadata; matched profile ${userId} by ${matchedBy}`)
  }

  const { data: current, error: readErr } = await supabase
    .from('profiles')
    .select('stripe_subscription_id, stripe_customer_id')
    .eq('id', userId)
    .maybeSingle()
  if (readErr) {
    throw new Error(`Failed to read profile ${userId}: ${readErr.message}`)
  }
  if (!current) {
    console.warn(`Subscription webhook matched no profile for userId ${userId} (subscription ${subscription.id})`)
    return
  }

  // A profile already on a different subscription only moves onto this one if
  // this one is live. Otherwise a stray event from an old or replaced
  // subscription could knock the customer off the one they're paying for.
  const onOther =
    !!current.stripe_subscription_id && current.stripe_subscription_id !== subscription.id
  if (onOther && subscription.status !== 'active' && subscription.status !== 'trialing') {
    console.warn(
      `Ignoring ${subscription.status} subscription ${subscription.id}: profile ${userId} is on ${current.stripe_subscription_id}`
    )
    return
  }

  // In Stripe v20, current_period_end/start moved to items.data[0]
  const firstItem = subscription.items?.data?.[0]
  const periodEnd = firstItem?.current_period_end
  const periodStart = firstItem?.current_period_start

  // Only write the period dates when Stripe actually gave them to us — never
  // blank out a good value because a particular event omitted the field.
  const update: Record<string, unknown> = {
    stripe_subscription_id: subscription.id,
    subscription_status: mapStatus(subscription.status),
  }
  // A new subscription starts a new allowance. Renewals reset it in
  // handleInvoicePaymentSucceeded, but nothing else did for someone who lapsed
  // and came back, so they carried last period's count into the new one.
  if (current.stripe_subscription_id !== subscription.id) {
    update.postcards_used_this_period = 0
  }
  if (periodEnd) update.subscription_period_end = new Date(periodEnd * 1000).toISOString()
  if (periodStart) update.current_period_start = new Date(periodStart * 1000).toISOString()

  // Matched by email: no profile holds this customer yet, so record it here and
  // the invoice handlers (allowance reset, payment failed) can find it later.
  // A profile that already has a different customer keeps it; we never
  // silently repoint which card gets charged.
  const customerId = customerIdOf(subscription)
  if (matchedBy === 'email' && customerId) {
    if (!current.stripe_customer_id) {
      update.stripe_customer_id = customerId
    } else if (current.stripe_customer_id !== customerId) {
      console.warn(
        `Profile ${userId} is on customer ${current.stripe_customer_id} but subscription ${subscription.id} belongs to ${customerId}; left the profile's customer as it was`
      )
    }
  }

  const { error } = await supabase
    .from('profiles')
    .update(update)
    .eq('id', userId)

  // Throw on a real DB error so the route 500s and Stripe retries, rather than
  // silently dropping a subscription state change.
  if (error) {
    throw new Error(`Failed to update subscription for user ${userId}: ${error.message}`)
  }
}

export async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient()
  const match = await findProfileForSubscription(supabase, subscription)
  if (!match) {
    console.warn(`Deleted subscription ${subscription.id} matched no profile`)
    return
  }
  const { userId } = match

  // Only cancel the profile if this is the subscription it's on, or it has none
  // recorded. Deleting an old subscription that was replaced by hand must not
  // cancel the newer one.
  const { error } = await supabase
    .from('profiles')
    .update({ subscription_status: 'canceled' })
    .eq('id', userId)
    .or(`stripe_subscription_id.is.null,stripe_subscription_id.eq.${subscription.id}`)

  if (error) {
    throw new Error(`Failed to mark subscription canceled for user ${userId}: ${error.message}`)
  }
}

/**
 * Reset the postcard allowance when a subscription renews. Stripe can deliver
 * the same event twice, or retry it hours later, and a second reset would wipe
 * the cards sent since, so each invoice resets the count once (marked in
 * ops_state). Only the profile on this subscription is reset.
 */
export async function handleInvoicePaymentSucceeded(
  invoice: Stripe.Invoice
): Promise<void> {
  if (invoice.billing_reason !== 'subscription_cycle') return

  const supabase = createAdminClient()
  const customerId =
    typeof invoice.customer === 'string'
      ? invoice.customer
      : invoice.customer?.id

  if (!customerId || !invoice.id) return

  const markerKey = `usage-reset:${invoice.id}`
  const { data: done, error: markerErr } = await supabase
    .from('ops_state')
    .select('key')
    .eq('key', markerKey)
    .maybeSingle()
  if (markerErr) {
    throw new Error(`Failed to check the allowance reset for invoice ${invoice.id}: ${markerErr.message}`)
  }
  if (done) {
    console.info(`Invoice ${invoice.id} already reset the allowance; ignoring the repeat`)
    return
  }

  let reset = supabase
    .from('profiles')
    .update({ postcards_used_this_period: 0 })
    .eq('stripe_customer_id', customerId)
  const subscriptionId = subscriptionIdOfInvoice(invoice)
  if (subscriptionId) {
    reset = reset.or(`stripe_subscription_id.is.null,stripe_subscription_id.eq.${subscriptionId}`)
  }
  const { error } = await reset

  if (error) {
    throw new Error(`Failed to reset postcard allowance for customer ${customerId}: ${error.message}`)
  }

  const { error: saveErr } = await supabase
    .from('ops_state')
    .upsert({ key: markerKey, value: { at: new Date().toISOString() }, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  // The reset happened; a missing marker only matters if Stripe repeats the event.
  if (saveErr) console.error(`Could not record the allowance reset for invoice ${invoice.id}:`, saveErr.message)
}

async function fetchSubscriptionStatus(subscriptionId: string): Promise<Stripe.Subscription.Status> {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId)
  return sub.status
}

/** The subscription an invoice belongs to, if any (Stripe v20 moved it under `parent`). */
export function subscriptionIdOfInvoice(invoice: Stripe.Invoice): string | null {
  const sub = invoice.parent?.subscription_details?.subscription
  if (!sub) return null
  return typeof sub === 'string' ? sub : sub.id
}

/**
 * A subscription payment failed. Rather than trusting the event (it can arrive
 * late, or be retried after the customer has already paid), ask Stripe what
 * the subscription's status is now and record that. A subscription that is
 * active again is left alone, so a paying customer is never locked out by an
 * old event. Invoices that aren't for a subscription don't touch the status.
 */
export async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice,
  getSubscriptionStatus: (subscriptionId: string) => Promise<Stripe.Subscription.Status> = fetchSubscriptionStatus
): Promise<void> {
  const supabase = createAdminClient()
  const customerId =
    typeof invoice.customer === 'string'
      ? invoice.customer
      : invoice.customer?.id

  if (!customerId) return

  const subscriptionId = subscriptionIdOfInvoice(invoice)
  if (!subscriptionId) {
    console.info(`Invoice ${invoice.id} failed but isn't for a subscription; status left alone`)
    return
  }

  const status = await getSubscriptionStatus(subscriptionId)
  if (status === 'active' || status === 'trialing') {
    console.info(`Invoice ${invoice.id} failed, but subscription ${subscriptionId} is ${status} now; status left alone`)
    return
  }

  // Only the profile on this subscription (or on none yet) changes.
  const { error } = await supabase
    .from('profiles')
    .update({ subscription_status: mapStatus(status) })
    .eq('stripe_customer_id', customerId)
    .or(`stripe_subscription_id.is.null,stripe_subscription_id.eq.${subscriptionId}`)

  if (error) {
    throw new Error(`Failed to record ${status} for customer ${customerId}: ${error.message}`)
  }
}
