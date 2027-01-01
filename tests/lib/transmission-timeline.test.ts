import { describe, expect, it } from 'vitest'
import { computeDonation } from '../../src/lib/tax-engine.js'
import {
  addYearsIso,
  buildTransmissionTimeline,
  DONATION_RECALL_YEARS,
  simulateWhatIfGift,
  type TimelineGift,
} from '../../src/lib/transmission-timeline.js'

function gift(
  id: string,
  beneficiaryName: string,
  giftDate: string,
  montant: number,
  droitsPayes: number | null = 0,
  regime: TimelineGift['regime'] = 'ordinaire',
): TimelineGift {
  return { id, beneficiaryName, giftDate, montant, droitsPayes, regime }
}

describe('transmission timeline', () => {
  it('computes available allowance, release slices and future replenishment per child', () => {
    const timeline = buildTransmissionTimeline(
      [
        gift('a', 'Claire', '2018-05-01', 40_000),
        gift('b', 'Claire', '2022-01-01', 30_000),
      ],
      { asOf: '2026-12-30', beneficiaryNames: ['Lucas', 'Claire'] },
    )

    expect(timeline.allowancePerChild).toBe(100_000)
    expect(timeline.recallYears).toBe(DONATION_RECALL_YEARS)
    expect(timeline.beneficiaries.map((lane) => lane.beneficiaryName)).toEqual(['Lucas', 'Claire'])

    const claire = timeline.beneficiaries.find((lane) => lane.beneficiaryName === 'Claire')!
    expect(claire.usedAmount).toBe(70_000)
    expect(claire.availableNow).toBe(30_000)
    expect(claire.usedPercent).toBe(70)
    expect(claire.activeSlices.map((slice) => slice.releaseDate)).toEqual(['2033-05-01', '2037-01-01'])
    expect(claire.nextReleaseDate).toBe('2033-05-01')
    expect(claire.nextReleaseAmount).toBe(40_000)
    expect(claire.nextFullAllowanceDate).toBe('2037-01-01')

    const lucas = timeline.beneficiaries.find((lane) => lane.beneficiaryName === 'Lucas')!
    expect(lucas.availableNow).toBe(100_000)
    expect(lucas.activeSlices).toHaveLength(0)
    expect(lucas.nextReleaseDate).toBeNull()
  })

  it('releases a gift exactly on its 15-year anniversary and keeps the day-before gift active', () => {
    const released = buildTransmissionTimeline(
      [gift('old', 'Claire', '2011-01-01', 100_000)],
      { asOf: '2026-01-01' },
    )
    const releasedLane = released.beneficiaries[0]
    expect(releasedLane.activeSlices).toHaveLength(0)
    expect(releasedLane.releasedSlices).toHaveLength(1)
    expect(releasedLane.availableNow).toBe(100_000)

    const active = buildTransmissionTimeline(
      [gift('recent', 'Claire', '2011-01-02', 100_000)],
      { asOf: '2026-01-01' },
    )
    const activeLane = active.beneficiaries[0]
    expect(activeLane.activeSlices).toHaveLength(1)
    expect(activeLane.availableNow).toBe(0)
    expect(activeLane.nextReleaseDate).toBe('2026-01-02')
    expect(activeLane.nextReleaseAmount).toBe(100_000)
  })

  it('caps allowance usage when recalled gifts exceed the allowance', () => {
    const timeline = buildTransmissionTimeline(
      [
        gift('a', 'Claire', '2015-03-01', 80_000),
        gift('b', 'Claire', '2020-03-01', 50_000),
      ],
      { asOf: '2026-12-30' },
    )
    const lane = timeline.beneficiaries[0]
    expect(lane.usedAmount).toBe(100_000)
    expect(lane.availableNow).toBe(0)
    expect(lane.nextReleaseDate).toBe('2030-03-01')
    expect(lane.nextReleaseAmount).toBe(50_000)
    expect(lane.nextFullAllowanceDate).toBe('2035-03-01')

    // Releasing the small first gift does not free allowance while the second still saturates it.
    const saturated = buildTransmissionTimeline(
      [
        gift('small', 'Claire', '2015-03-01', 10_000),
        gift('large', 'Claire', '2020-03-01', 140_000),
      ],
      { asOf: '2026-12-30' },
    )
    const saturatedLane = saturated.beneficiaries[0]
    expect(saturatedLane.nextReleaseDate).toBe('2035-03-01')
    expect(saturatedLane.nextReleaseAmount).toBe(100_000)
  })

  it('ignores 790 G and 790 A bis gifts and flags incomplete or invalid records', () => {
    const timeline = buildTransmissionTimeline(
      [
        gift('gift790', 'Claire', '2022-01-01', 50_000, null, '790G'),
        gift('gift790bis', 'Claire', '2023-01-01', 60_000, null, '790Abis'),
        gift('ordinary', 'Claire', '2020-01-01', 20_000),
        gift('bad-date', 'Claire', '2024-02-30', 10_000),
        gift('future', 'Claire', '2027-01-01', 10_000),
        gift('missing-rights', 'Claire', '2021-01-01', 10_000, null),
        gift('blank-name', ' ', '2021-01-01', 10_000),
        gift('unknown-regime', 'Claire', '2021-01-01', 10_000, 0, 'inconnu'),
      ],
      { asOf: '2026-12-30' },
    )

    expect(timeline.excludedNonOrdinaryCount).toBe(2)
    expect(timeline.invalidGifts).toHaveLength(5)
    const claire = timeline.beneficiaries.find((lane) => lane.beneficiaryName === 'Claire')!
    expect(claire.availableNow).toBe(80_000)
    expect(claire.activeSlices).toHaveLength(1)
    expect(claire.activeSlices[0].id).toBe('ordinary')
  })

  it('groups beneficiary names case-insensitively while preserving the family label', () => {
    const timeline = buildTransmissionTimeline(
      [
        gift('a', 'claire', '2020-01-01', 20_000),
        gift('b', ' Claire ', '2021-01-01', 30_000),
      ],
      { asOf: '2026-12-30', beneficiaryNames: ['Claire'] },
    )
    expect(timeline.beneficiaries).toHaveLength(1)
    expect(timeline.beneficiaries[0].beneficiaryName).toBe('Claire')
    expect(timeline.beneficiaries[0].availableNow).toBe(50_000)
  })

  it('simulates a gift within the remaining allowance without immediate rights', () => {
    const result = simulateWhatIfGift([], {
      beneficiaryName: 'Claire',
      montant: 20_000,
      asOf: '2026-12-30',
    })

    expect(result.unsupportedReason).toBeUndefined()
    expect(result.availableBefore).toBe(100_000)
    expect(result.availableAfter).toBe(80_000)
    expect(result.droits).toBe(0)
    expect(result.newGiftReleaseDate).toBe('2041-12-30')
    expect(result.nextReleaseDate).toBe('2041-12-30')
    expect(result.nextReleaseAmount).toBe(20_000)
    expect(result.nextFullAllowanceDate).toBe('2041-12-30')
  })

  it('simulates immediate rights above the remaining allowance using the shared donation engine', () => {
    const gifts = [gift('prior', 'Claire', '2022-01-01', 70_000)]
    const result = simulateWhatIfGift(gifts, {
      beneficiaryName: 'Claire',
      montant: 50_000,
      asOf: '2026-12-30',
    })
    const expected = computeDonation({
      montant: 50_000,
      type: 'enfant',
      count: 1,
      dateDon: '2026-12-30',
      donationsAnterieures: [
        { regime: 'ordinaire', date: '2022-01-01', montant: 70_000, droitsPayes: 0 },
      ],
    })

    expect(result.unsupportedReason).toBeUndefined()
    expect(result.availableBefore).toBe(30_000)
    expect(result.availableAfter).toBe(0)
    expect(result.abattementApplied).toBe(30_000)
    expect(result.assietteTaxable).toBe(20_000)
    expect(result.droits).toBe(expected.droitsTotal)
    expect(result.droitsTotal).toBe(2_194)
    expect(result.nextReleaseDate).toBe('2037-01-01')
    expect(result.nextReleaseAmount).toBe(50_000)
    expect(result.nextFullAllowanceDate).toBe('2041-12-30')
  })

  it('deducts previously paid rights in the what-if simulation', () => {
    const result = simulateWhatIfGift(
      [gift('prior', 'Claire', '2020-01-01', 100_000, 0)],
      { beneficiaryName: 'Claire', montant: 15_932, asOf: '2026-12-30' },
    )
    expect(result.availableBefore).toBe(0)
    expect(result.droitsTotal).toBe(1_381)
  })

  it('handles zero amounts and refuses to simulate on invalid beneficiary records', () => {
    const zero = simulateWhatIfGift([], {
      beneficiaryName: 'Claire',
      montant: 0,
      asOf: '2026-12-30',
    })
    expect(zero.droits).toBe(0)
    expect(zero.availableBefore).toBe(100_000)
    expect(zero.availableAfter).toBe(100_000)

    const invalid = simulateWhatIfGift(
      [gift('broken', 'Claire', '2020-01-01', 20_000, null)],
      { beneficiaryName: 'Claire', montant: 10_000, asOf: '2026-12-30' },
    )
    expect(invalid.unsupportedReason).toMatch(/incomplets ou invalides/)
    expect(invalid.droits).toBe(0)

    const sameDay = simulateWhatIfGift(
      [gift('today', 'Claire', '2026-12-30', 20_000)],
      { beneficiaryName: 'Claire', montant: 10_000, asOf: '2026-12-30' },
    )
    expect(sameDay.unsupportedReason).toMatch(/déjà enregistré/)
  })

  it('clamps 29 February when adding 15 years', () => {
    expect(addYearsIso('2024-02-29', 15)).toBe('2039-02-28')
    expect(addYearsIso('2020-05-01', 15)).toBe('2035-05-01')
  })
})
