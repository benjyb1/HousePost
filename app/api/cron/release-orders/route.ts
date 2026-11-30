import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendPostcard, buildRecipient } from '@/lib/postcards/stannp'
import { refundPostcardCharge } from '@/lib/stripe/billing'
import { sendAdminAlert } from '@/lib/email/resend'
import {
  classifyDispatchError,
  describeCategory,
  isUnconfirmedDispatch,
  optedOutFailure,
  refundFailedMessage,
  retryDelayMinutes,
  MAX_RETRIES,
} from '@/lib/postcards/failure'
import { loadSuppressionKeys, isSuppressed } from '@/lib/leads/suppression'
import { findOvercharge, overchargeAlert } from '@/lib/postcards/allowance-check'
import { getPrintBalancePence, lowBalancePence } from '@/lib/postcards/stannp-account'
import { shouldAlert, markAlerted, clearAlert } from '@/lib/ops/state'
import {
  notifyCustomersDelayed,
  notifyCustomersFailed,
  type AffectedCard,
} from '@/lib/postcards/customer-notify'
import { verifyCronRequest } from '@/lib/cron/auth'

export const maxDuration = 60

// Bound the work per run so we stay inside maxDuration even when each Stannp
// call takes a moment. Any backlog beyond this drains on the next run (the
// schedule fires every 5 minutes).
const MAX_ORDERS_PER_RUN = 100

// Stop claiming new cards this far into a run. A Stannp call can take up to
// STANNP_TIMEOUT_MS (20s), so the last card finishes inside maxDuration (60s)
// instead of the function being killed mid-send, which would leave the card
// in 'dispatching' with nobody knowing whether it printed.
const CLAIM_DEADLINE_MS = 35_000

// A row that has been in 'dispatching' longer than this almost certainly crashed
// mid-send (between the atomic claim and the status write). We alert on these but
// NEVER auto-retry them — the Stannp call may already have posted the card, so a
// retry could double-print.
const STUCK_DISPATCHING_MINUTES = 10

// A row left in 'pending' this long almost certainly comes from a charge whose
// outcome was ambiguous (network/timeout after the PaymentIntent was created):
// the send route deliberately does NOT unwind those, to avoid a charged-but-freed
// state. They carry no release_at so the cron never posts them, and nothing else
// sweeps them, so their leads stay claimed. Alert so an operator reconciles.
const STUCK_PENDING_MINUTES = 20

// A failed or cancelled paid card is marked refund_pending just before its
// refund is attempted and cleared straight after. One still marked after this
// long was cut off mid-refund (the function timed out or crashed), so the
// refund, the lead and the allowance all need checking by hand.
const STUCK_REFUND_MINUTES = 10

/** Thrown before printing when the address opted out during the cool-off. */
class OptedOutError extends Error {}

// How often the admin hears about an ongoing supplier-side problem. Hard
// failures (address/design) and the first sight of a new problem always email.
const DELAYED_ALERT_MINUTES = 60
const LOW_BALANCE_ALERT_MINUTES = 24 * 60

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * Release cron (feature 6.4). Finds held postcard orders whose cool-off has
 * expired (status 'held', release_at <= now) and posts them via Stannp.
 *
 * Ordering guarantees:
 *   • Usage was already counted and the card already charged at hold creation,
 *     so this route counts NOTHING and charges NOTHING — it only dispatches.
 *   • Each row is atomically claimed 'held' -> 'dispatching' BEFORE Stannp is
 *     called. If the claim returns no row, a cancel beat us to it and we skip,
 *     so a card is never both refunded and posted.
 *   • A per-order failure is classified (lib/postcards/failure.ts):
 *       – a problem on OUR side (empty print balance, supplier down, bad
 *         credentials) puts the row back to 'held' with release_at pushed out
 *         on a backoff ladder. The customer keeps the card, keeps the charge,
 *         and is told it is delayed. It retries on its own once the problem
 *         clears, up to MAX_RETRIES, then is failed like any other.
 *       – a problem with THIS card (address, design) fails it now: the row is
 *         marked 'failed' with a plain-English reason, any up-front charge is
 *         refunded, the reserved allowance handed back, and the lead freed so
 *         it returns to New leads. The customer is told why.
 *     Either way the run continues with the next card.
 *   • Rows print from a per-order design SNAPSHOT captured at hold time, so a
 *     design change during the cool-off cannot alter what actually goes out.
 */
export async function POST(request: Request) {
  if (!verifyCronRequest(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startedAt = Date.now()
  const supabase = createAdminClient()
  const nowIso = new Date().toISOString()

  // Detect rows stuck in 'dispatching' from an earlier crashed run and alert on
  // them. We do NOT touch or retry them: the earlier Stannp call may already have
  // posted the card, so a retry could double-print. These need operator review.
  const stuckCutoffIso = new Date(
    Date.now() - STUCK_DISPATCHING_MINUTES * 60_000
  ).toISOString()
  const { data: stuck } = await supabase
    .from('postcard_jobs')
    .select('id, user_id, dispatching_at')
    .eq('status', 'dispatching')
    .lt('dispatching_at', stuckCutoffIso)
    .limit(MAX_ORDERS_PER_RUN)
  if (stuck && stuck.length > 0) {
    const ids = stuck.map((r) => r.id as string)
    console.error(
      `Release cron: ${stuck.length} postcard job(s) stuck in 'dispatching' (>${STUCK_DISPATCHING_MINUTES}m):`,
      ids.join(', ')
    )
    if (await shouldAlert(supabase, 'stuck-dispatching', DELAYED_ALERT_MINUTES)) {
      try {
        await sendAdminAlert(
          `[Housepost] ${stuck.length} postcard job(s) stuck 'dispatching' – needs review`,
          `<p><strong>${stuck.length}</strong> postcard job(s) have been in the transient
            <code>dispatching</code> state for over ${STUCK_DISPATCHING_MINUTES} minutes, which points to a
            crash mid-send. They were NOT auto-retried (a retry could double-print). Check the print
            account for each before deciding whether to mark them dispatched or failed:</p>
           <pre>${ids.join('\n')}</pre>`
        )
        await markAlerted(supabase, 'stuck-dispatching')
      } catch (alertErr) {
        console.error('Release cron: failed to send stuck-dispatching alert:', alertErr)
      }
    }
  }

  // Detect rows stuck in 'pending' (an ambiguous charge that we deliberately did
  // not unwind). Alert only — a human must decide, against Stripe, whether the
  // charge landed before freeing the leads and handing the allowance back.
  const pendingCutoffIso = new Date(
    Date.now() - STUCK_PENDING_MINUTES * 60_000
  ).toISOString()
  const { data: stuckPending } = await supabase
    .from('postcard_jobs')
    .select('id, user_id, batch_id')
    .eq('status', 'pending')
    .lt('created_at', pendingCutoffIso)
    .limit(MAX_ORDERS_PER_RUN)
  if (stuckPending && stuckPending.length > 0) {
    const ids = stuckPending.map((r) => r.id as string)
    console.error(
      `Release cron: ${stuckPending.length} postcard job(s) stuck 'pending' (>${STUCK_PENDING_MINUTES}m):`,
      ids.join(', ')
    )
    if (await shouldAlert(supabase, 'stuck-pending', DELAYED_ALERT_MINUTES)) {
      try {
        await sendAdminAlert(
          `[Housepost] ${stuckPending.length} postcard job(s) stuck 'pending' – needs review`,
          `<p><strong>${stuckPending.length}</strong> postcard job(s) have sat in <code>pending</code>
            for over ${STUCK_PENDING_MINUTES} minutes. This points to a charge whose outcome was
            ambiguous. Check Stripe for each batch before deciding whether to release, refund, or free
            the leads:</p><pre>${ids.join('\n')}</pre>`
        )
        await markAlerted(supabase, 'stuck-pending')
      } catch (alertErr) {
        console.error('Release cron: failed to send stuck-pending alert:', alertErr)
      }
    }
  }

  // Refunds cut off part-way (see STUCK_REFUND_MINUTES). Alert only: the
  // refund may or may not have reached Stripe, so a person checks first.
  const refundCutoffIso = new Date(Date.now() - STUCK_REFUND_MINUTES * 60_000).toISOString()
  const { data: stuckRefunds } = await supabase
    .from('postcard_jobs')
    .select('id, user_id, status, stripe_payment_intent_id, charge_amount_pence')
    .eq('postgrid_status', 'refund_pending')
    .lt('updated_at', refundCutoffIso)
    .limit(MAX_ORDERS_PER_RUN)
  if (stuckRefunds && stuckRefunds.length > 0) {
    const lines = stuckRefunds.map(
      (r) => `${r.id} (${r.status}, user ${r.user_id}, PaymentIntent ${r.stripe_payment_intent_id ?? 'none'}, ${r.charge_amount_pence ?? '?'}p)`
    )
    console.error(`Release cron: ${stuckRefunds.length} refund(s) cut off part-way:`, lines.join('; '))
    if (await shouldAlert(supabase, 'stuck-refund', DELAYED_ALERT_MINUTES)) {
      try {
        await sendAdminAlert(
          `[Housepost] ${stuckRefunds.length} refund(s) may not have gone through – needs review`,
          `<p>These cards were failed or cancelled and their refund was started, but the run stopped
            before it finished. For each one, check the PaymentIntent in Stripe and refund the card if it
            wasn't. Then check the home is back in the customer's list and their card count was handed back.
            Finally set <code>postgrid_status</code> to null (refunded) or <code>refund_failed</code>.</p>
           <pre>${escapeHtml(lines.join('\n'))}</pre>`
        )
        await markAlerted(supabase, 'stuck-refund')
      } catch (alertErr) {
        console.error('Release cron: failed to send stuck-refund alert:', alertErr)
      }
    }
  }

  // Due held orders, oldest first. The `postgrid_letter_id IS NULL` guard is a
  // belt-and-braces stop against ever re-sending: a row that has already been
  // dispatched carries a letter id, so even if its status somehow flapped back to
  // 'held' it could never be picked up and posted twice.
  const { data: due, error: dueErr } = await supabase
    .from('postcard_jobs')
    .select('id, user_id, lead_id, lead_month, batch_id, recipient_address_line, recipient_postcode, held_design_front_url, held_design_back_url, stripe_payment_intent_id, charge_amount_pence, was_included_in_subscription, retry_count')
    .eq('status', 'held')
    .lte('release_at', nowIso)
    .is('postgrid_letter_id', null)
    .order('release_at', { ascending: true })
    .limit(MAX_ORDERS_PER_RUN)

  if (dueErr) {
    console.error('Release cron: could not read due orders:', dueErr)
    return NextResponse.json({ error: dueErr.message }, { status: 500 })
  }

  // Screen again at release: a household can opt out during the cool-off or
  // while a card is delayed. Fails closed: if the list can't be read, nothing
  // prints this run and the cards wait for the next one.
  let suppressionKeys = new Set<string>()
  if ((due ?? []).length > 0) {
    try {
      suppressionKeys = await loadSuppressionKeys(supabase)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('Release cron: could not read the opt-out list, printing nothing this run:', msg)
      if (await shouldAlert(supabase, 'suppression-read', DELAYED_ALERT_MINUTES)) {
        try {
          await sendAdminAlert(
            '[Housepost] Postcards are waiting: the opt-out list could not be read',
            `<p>The release run couldn't read the do-not-contact list, so it printed nothing rather than risk
              posting to someone who opted out. Cards stay queued and go out once the list can be read.</p>
             <pre>${escapeHtml(msg)}</pre>`
          )
          await markAlerted(supabase, 'suppression-read')
        } catch (alertErr) {
          console.error('Release cron: failed to send suppression-read alert:', alertErr)
        }
      }
      return NextResponse.json({ error: 'Opt-out list unavailable; nothing released' }, { status: 503 })
    }
  }

  let dispatched = 0
  let failed = 0
  let delayed = 0
  let skipped = 0
  const reasons: string[] = []
  const delayedCards: AffectedCard[] = []
  const failedCards: AffectedCard[] = []
  const rawErrors: { jobId: string; category: string; error: string; retry: number }[] = []
  // Cards whose print request went out but whose outcome we couldn't confirm,
  // and cards that printed but whose 'dispatched' write failed. Both stay in
  // 'dispatching' (never retried) and go to the admin straight away.
  const needsReview: { jobId: string; detail: string }[] = []
  // Failed cards whose lead or allowance couldn't be handed back.
  const tidyProblems: string[] = []
  // Customers who lost a FREE card this run (see lib/postcards/allowance-check).
  const lostFreeCard = new Set<string>()
  let deferred = 0

  for (const job of due ?? []) {
    const jobId = job.id as string

    if (Date.now() - startedAt > CLAIM_DEADLINE_MS) {
      // Out of time for this run; the rest stay 'held' and go on the next one.
      deferred++
      continue
    }

    // Atomically claim the row so a concurrent cancel (or overlapping cron run)
    // can't also act on it. Only a row still 'held' is claimable.
    const { data: claimed, error: claimErr } = await supabase
      .from('postcard_jobs')
      .update({ status: 'dispatching', dispatching_at: new Date().toISOString() })
      .eq('id', jobId)
      .eq('status', 'held')
      // Still due: an overlapping run may have just put this card back with a
      // later retry time, and it must wait for that.
      .lte('release_at', nowIso)
      .is('postgrid_letter_id', null)
      .select('id')
    if (claimErr) {
      failed++
      reasons.push(`${jobId}: claim error ${claimErr.message}`)
      continue
    }
    if (!claimed || claimed.length === 0) {
      // Cancelled or picked up elsewhere between the SELECT and now.
      skipped++
      continue
    }

    try {
      // Print from the design SNAPSHOT taken at hold time, never the live profile
      // designs — a change or removal during the cool-off must not alter or break
      // what actually goes out versus what the user previewed and paid for.
      const frontUrl = job.held_design_front_url as string | null
      const backUrl = job.held_design_back_url as string | null
      if (!frontUrl || !backUrl) {
        throw new Error('Postcard design snapshot is missing for this order')
      }

      if (isSuppressed(suppressionKeys, job.recipient_address_line as string, job.recipient_postcode as string)) {
        throw new OptedOutError('Address is on the do-not-contact list (opted out after the order)')
      }

      const recipient = buildRecipient(
        job.recipient_address_line as string,
        job.recipient_postcode as string
      )

      const idempotencyKey = createHash('sha256')
        .update(`postcard:${job.user_id}:${job.lead_id}:${job.lead_month}`)
        .digest('hex')
        .slice(0, 40)

      let sent: { id: string; status: string }
      try {
        sent = await sendPostcard({
          to: recipient,
          frontUrl,
          backUrl,
          // Searchable in Stannp's reporting, so an unclear order can be found by job.
          tags: [idempotencyKey, jobId],
        })
      } catch (sendErr) {
        if (!isUnconfirmedDispatch(sendErr)) throw sendErr
        // The request went out and we can't tell whether Stannp created the
        // order. Leave the card in 'dispatching': it is never retried from
        // there, and the ops page lists it under "Stuck".
        const msg = sendErr instanceof Error ? sendErr.message : String(sendErr)
        console.error(`Release dispatch outcome unknown for job ${jobId}:`, msg)
        const { error: noteErr } = await supabase
          .from('postcard_jobs')
          .update({
            last_error: `Outcome unknown, not retried: ${msg}`,
            last_error_at: new Date().toISOString(),
            failure_category: 'printer',
          })
          .eq('id', jobId)
          .eq('status', 'dispatching')
        if (noteErr) console.error(`Release cron: could not note unknown outcome for ${jobId}:`, noteErr)
        needsReview.push({ jobId, detail: `print request sent, outcome unknown (Stannp tags ${idempotencyKey}, ${jobId}): ${msg}` })
        reasons.push(`${jobId}: outcome unknown, left for review: ${msg}`)
        continue
      }
      const { id: postcardId, status } = sent

      const { error: recordErr } = await supabase
        .from('postcard_jobs')
        .update({
          postgrid_letter_id: postcardId,
          postgrid_status: status,
          status: 'dispatched',
          dispatched_at: new Date().toISOString(),
          // A card that was delayed and then went out is no longer an error.
          last_error: null,
          last_error_at: null,
          failure_category: null,
        })
        .eq('id', jobId)
      if (recordErr) {
        // Printed, but not recorded. The row stays 'dispatching', which is
        // never retried, so it can't print twice; tell the admin the id.
        console.error(`Release cron: job ${jobId} printed as ${postcardId} but the write failed:`, recordErr)
        needsReview.push({ jobId, detail: `printed as Stannp order ${postcardId} (${status}), but marking it dispatched failed: ${recordErr.message}` })
        reasons.push(`${jobId}: printed as ${postcardId}, record failed`)
        dispatched++
        continue
      }

      dispatched++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error(`Release dispatch failed for job ${jobId}:`, msg)

      const outcome = err instanceof OptedOutError ? optedOutFailure() : classifyDispatchError(msg)
      const previousRetries = (job.retry_count as number | null) ?? 0
      const common: AffectedCard = {
        userId: job.user_id as string,
        batchId: (job.batch_id as string | null) ?? null,
        jobId,
        addressLine: job.recipient_address_line as string,
        message: outcome.delayedMessage,
      }
      rawErrors.push({ jobId, category: outcome.category, error: msg, retry: previousRetries })

      // ── Our-side problem: keep the card, retry later ─────────────────────
      if (outcome.retryable && previousRetries < MAX_RETRIES) {
        const nextRetry = previousRetries + 1
        const releaseAt = new Date(
          Date.now() + retryDelayMinutes(nextRetry) * 60_000
        ).toISOString()
        const { error: heldErr } = await supabase
          .from('postcard_jobs')
          .update({
            status: 'held',
            release_at: releaseAt,
            dispatching_at: null,
            retry_count: nextRetry,
            last_error: msg,
            last_error_at: new Date().toISOString(),
            failure_category: outcome.category,
          })
          .eq('id', jobId)
        if (heldErr) {
          // Not sent, but stuck in 'dispatching' until someone puts it back.
          console.error(`Release cron: could not put job ${jobId} back to held:`, heldErr)
          needsReview.push({ jobId, detail: `NOT printed (${msg}); putting it back in the queue failed: ${heldErr.message}. Safe to set status back to held.` })
        }
        delayed++
        reasons.push(`${jobId}: delayed (${outcome.category}, retry ${nextRetry}) ${msg}`)
        // Tell the customer once, on the first delay — not on every retry.
        if (previousRetries === 0) delayedCards.push(common)
        continue
      }

      // ── This card cannot go: fail it and make the customer whole ─────────
      const paymentIntentId = job.stripe_payment_intent_id as string | null
      const chargePence = (job.charge_amount_pence as number | null) ?? 0
      const wasPaid = job.was_included_in_subscription === false
      const owesRefund = wasPaid && !!paymentIntentId && chargePence > 0
      const { error: failErr } = await supabase
        .from('postcard_jobs')
        .update({
          status: 'failed',
          failed_at: new Date().toISOString(),
          failure_category: outcome.category,
          failure_reason: outcome.failedMessage,
          last_error: msg,
          last_error_at: new Date().toISOString(),
          // Cleared once the refund lands. If the run dies first, the stuck
          // check above finds it (see STUCK_REFUND_MINUTES).
          ...(owesRefund ? { postgrid_status: 'refund_pending' } : {}),
        })
        .eq('id', jobId)
      if (failErr) {
        // Don't refund or free the lead for a row the database still shows as
        // sending; a person finishes this one.
        console.error(`Release cron: could not mark job ${jobId} failed:`, failErr)
        needsReview.push({ jobId, detail: `NOT printed (${msg}); marking it failed didn't save (${failErr.message}), so no refund or unwind was done.` })
        failed++
        continue
      }

      // The card was NOT sent, so refund any up-front charge on this row and free
      // the lead so it returns to New leads. Without this a failed paid card
      // would be charged-but-never-sent, and the lead would sit under "Send
      // again" where it could be charged a second time.
      let customerMessage = outcome.failedMessage
      if (owesRefund && paymentIntentId) {
        try {
          await refundPostcardCharge({
            paymentIntentId,
            amountPence: chargePence,
            // Per-job key: each failed card is refunded at most once even if the
            // cron re-encounters it, and other cards on the same PaymentIntent are
            // unaffected.
            idempotencyKey: `postcard-release-refund:${jobId}`,
          })
          const { error: clearErr } = await supabase
            .from('postcard_jobs')
            .update({ postgrid_status: null })
            .eq('id', jobId)
            .eq('postgrid_status', 'refund_pending')
          if (clearErr) console.error(`Release cron: refunded job ${jobId} but could not clear its marker:`, clearErr)
        } catch (refundErr) {
          const rmsg = refundErr instanceof Error ? refundErr.message : String(refundErr)
          console.error(`Release refund failed for job ${jobId}:`, rmsg)
          customerMessage = refundFailedMessage(outcome.failedMessage)
          await supabase
            .from('postcard_jobs')
            .update({ postgrid_status: 'refund_failed', failure_reason: customerMessage })
            .eq('id', jobId)
          try {
            await sendAdminAlert(
              `[Housepost] Postcard send failed AND refund failed – job ${jobId}`,
              `<p>Postcard job <strong>${jobId}</strong> failed to send and the automatic refund of
                ${chargePence}p against PaymentIntent <strong>${paymentIntentId}</strong> also failed.
                Check the PaymentIntent in Stripe first (a timed-out refund may still have gone
                through), then refund by hand if it didn't.</p><pre>${escapeHtml(rmsg)}</pre>`
            )
          } catch (alertErr) {
            console.error(`Release cron: failed to alert on refund failure for job ${jobId}:`, alertErr)
          }
          reasons.push(`${jobId}: send failed AND refund failed`)
        }
      }

      // Free the lead (scoped to this job) so it goes back to New leads — or,
      // for a re-send, back to its previous finished job — rather than staying
      // attached to a failed order.
      if (job.lead_id) {
        const { error: relinkErr } = await supabase.rpc('relink_lead_after_unwind', {
          p_lead_id: job.lead_id as string,
          p_job_id: jobId,
        })
        if (relinkErr) tidyProblems.push(`${jobId}: free lead ${job.lead_id}: ${relinkErr.message}`)
      }

      // Hand back the reserved allowance for this un-sent card (mirrors cancel),
      // so freeing the lead for re-send can't double-count usage.
      const { error: decErr } = await supabase.rpc('decrement_postcards_used', {
        p_user_id: job.user_id as string,
        p_amount: 1,
      })
      if (decErr) tidyProblems.push(`${jobId}: hand back 1 card of allowance to user ${job.user_id}: ${decErr.message}`)
      if (job.was_included_in_subscription === true) lostFreeCard.add(job.user_id as string)

      failed++
      reasons.push(`${jobId}: failed (${outcome.category}) ${msg}`)
      failedCards.push({ ...common, message: customerMessage })
    }
  }

  // A failed free card doesn't turn an already-paid card free. Not refunded
  // automatically (Benjy's call, 30 Nov 2026); the admin is told instead.
  for (const userId of lostFreeCard) {
    try {
      const o = await findOvercharge(supabase, userId)
      if (!o) continue
      const { subject, html } = overchargeAlert(userId, o, 'A free card failed to print')
      await sendAdminAlert(subject, html)
    } catch (err) {
      console.error(`Release cron: allowance check failed for ${userId}:`, err)
    }
  }

  if (tidyProblems.length > 0) {
    console.error('Release cron: unwind problems after failed cards:', tidyProblems)
    try {
      await sendAdminAlert(
        `[Housepost] ${tidyProblems.length} failed card(s) left some tidying undone`,
        `<p>These cards failed and were not printed, but freeing the home or handing back the card
          count didn't save. The customer may be missing a home from their list or have a count one too high.</p>
         <pre>${escapeHtml(tidyProblems.join('\n'))}</pre>`
      )
    } catch (alertErr) {
      console.error('Release cron: failed to send tidy alert:', alertErr)
    }
  }

  if (needsReview.length > 0) {
    // Every one of these needs a person, so no rate limit.
    try {
      await sendAdminAlert(
        `[Housepost] ${needsReview.length} postcard(s) need checking before anything else is done`,
        `<p>These cards were handed to the printer but the result is unclear, or they printed and the
          database write failed. They are left in <code>dispatching</code> and will <strong>not</strong> be
          retried automatically, because sending again could print them twice. Search the print account's
          reporting for the job id (it is sent as a tag), then mark each one dispatched or failed.</p>
         <pre>${escapeHtml(needsReview.map((r) => `${r.jobId}: ${r.detail}`).join('\n'))}</pre>`
      )
    } catch (alertErr) {
      console.error('Release cron: failed to send needs-review alert:', alertErr)
    }
  }

  // ── Tell people ─────────────────────────────────────────────────────────
  // Customers: one notification per batch, best-effort.
  try {
    if (delayedCards.length > 0) await notifyCustomersDelayed(delayedCards)
    if (failedCards.length > 0) await notifyCustomersFailed(failedCards)
  } catch (notifyErr) {
    console.error('Release cron: customer notification failed:', notifyErr)
  }

  // Admin: hard failures always; ongoing delays at most hourly per category.
  if (rawErrors.length > 0) {
    const hard = rawErrors.filter((e) => !classifyDispatchError(e.error).retryable)
    const categories = [...new Set(rawErrors.map((e) => e.category))]
    let send = hard.length > 0
    for (const c of categories) {
      if (await shouldAlert(supabase, `dispatch-${c}`, DELAYED_ALERT_MINUTES)) send = true
    }
    if (send) {
      const rows = rawErrors
        .map(
          (e) =>
            `<tr><td>${e.jobId}</td><td>${escapeHtml(describeCategory(e.category))}</td><td>${e.retry}</td><td><code>${escapeHtml(e.error)}</code></td></tr>`
        )
        .join('')
      try {
        await sendAdminAlert(
          `[Housepost] ${delayed} delayed, ${failed} failed postcard(s) on this run`,
          `<p>The release cron could not print every due card. Delayed cards retry on their own;
            failed cards were refunded and their leads freed. Open <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.housepost.co.uk'}/admin/ops">/admin/ops</a>.</p>
           <table border="1" cellpadding="4" cellspacing="0">
             <tr><th>Job</th><th>Category</th><th>Retries so far</th><th>Raw error</th></tr>${rows}
           </table>`
        )
        for (const c of categories) await markAlerted(supabase, `dispatch-${c}`)
      } catch (alertErr) {
        console.error('Release cron: failed to send dispatch alert:', alertErr)
      }
    }
  } else if (dispatched > 0) {
    // A clean run after trouble: let the next problem email straight away.
    await clearAlert(supabase, 'dispatch-print_credit')
    await clearAlert(supabase, 'dispatch-printer')
    await clearAlert(supabase, 'dispatch-unknown')
  }

  // ── Print balance watch ─────────────────────────────────────────────────
  // Cheap, once per run. Emails at most daily while the balance is under the
  // low-water mark, so an operator tops up before the next batch is refused.
  let balancePence: number | null = null
  try {
    balancePence = await getPrintBalancePence()
    if (balancePence !== null && balancePence < lowBalancePence()) {
      if (await shouldAlert(supabase, 'low-balance', LOW_BALANCE_ALERT_MINUTES)) {
        await sendAdminAlert(
          `[Housepost] Print balance low: £${(balancePence / 100).toFixed(2)}`,
          `<p>The prepaid print balance is <strong>£${(balancePence / 100).toFixed(2)}</strong>, below the
            £${(lowBalancePence() / 100).toFixed(2)} low-water mark. New sends are refused when the balance
            cannot cover them. Top up from <a href="${process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.housepost.co.uk'}/admin/ops">/admin/ops</a>
            or switch on auto top-up in the print account.</p>`
        )
        await markAlerted(supabase, 'low-balance')
      }
    } else if (balancePence !== null) {
      await clearAlert(supabase, 'low-balance')
    }
  } catch (balErr) {
    console.error('Release cron: balance watch failed:', balErr)
  }

  return NextResponse.json({
    success: true,
    released: due?.length ?? 0,
    dispatched,
    delayed,
    failed,
    skipped,
    deferred,
    needsReview: needsReview.length,
    balancePence,
    ...(reasons.length > 0 ? { reasons } : {}),
  })
}

// Support GET for manual triggers / simple schedulers.
export async function GET(request: Request) {
  return POST(request)
}
