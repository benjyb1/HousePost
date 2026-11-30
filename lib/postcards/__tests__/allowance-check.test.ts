import { describe, expect, it } from 'vitest'
import { overchargedCards, overchargeAlert } from '../allowance-check'

describe('overchargedCards', () => {
  it('is zero while the free cards are all still going out', () => {
    expect(overchargedCards(5, 3)).toBe(0)
    expect(overchargedCards(5, 0)).toBe(0)
  })
  it('is zero when nothing was paid for', () => {
    expect(overchargedCards(2, 0)).toBe(0)
  })
  it('counts paid cards that a lost free card should have covered', () => {
    // 3 used, sent 5 (2 free, 3 paid), one free card failed.
    expect(overchargedCards(4, 3)).toBe(1)
    // Sent 5 free then 3 paid, then cancelled the first order.
    expect(overchargedCards(0, 3)).toBe(3)
  })
  it('never counts more paid cards than there are', () => {
    expect(overchargedCards(0, 2)).toBe(2)
  })
})

describe('overchargeAlert', () => {
  it('names the amount and the PaymentIntents to refund against', () => {
    const { subject, html } = overchargeAlert(
      'u1',
      { cards: 1, pence: 150, liveFree: 4, livePaid: 3, since: '2026-11-01T00:00:00Z', paymentIntents: ['pi_1'] },
      'A free card failed'
    )
    expect(subject).toContain('£1.50')
    expect(html).toContain('pi_1')
    expect(html).toContain('Nothing has been refunded automatically')
  })
})
