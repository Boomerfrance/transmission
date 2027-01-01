/**
 * Frise de transmission — 15-year donation abattement timeline.
 *
 * Reuses the donation semantics from tax-engine.ts:
 * only ordinary gifts (régime « ordinaire ») are recalled during the 15 years
 * following their date. Gifts under 790 G / 790 A bis have separate caps and
 * do not consume this ordinary allowance. The timeline and the what-if
 * simulation are estimates based on declared data, not tax advice.
 */

import {
  ABATTEMENTS_DONATION,
  computeDonation,
  type HeirType,
  type PriorDonation,
} from './tax-engine'

export const DONATION_RECALL_YEARS = 15
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const KNOWN_REGIMES = ['ordinaire', '790G', '790Abis'] as const

export type TimelineGiftRegime = PriorDonation['regime']

export interface TimelineGift {
  id: string
  beneficiaryName: string
  giftDate: string
  montant: number
  droitsPayes: number | null
  regime?: TimelineGiftRegime
}

export interface InvalidTimelineGift {
  id: string
  beneficiaryName: string
  reason: string
}

export interface TimelineSlice {
  id: string
  giftDate: string
  montant: number
  droitsPayes: number
  releaseDate: string
  /** Portion de l'abattement consommée par ce don (allocation chronologique). */
  allowanceUsed: number
  isActive: boolean
}

export interface BeneficiaryTimeline {
  beneficiaryName: string
  allowance: number
  activeSlices: TimelineSlice[]
  releasedSlices: TimelineSlice[]
  totalRecalled: number
  usedAmount: number
  availableNow: number
  usedPercent: number
  nextReleaseDate: string | null
  nextReleaseAmount: number
  nextFullAllowanceDate: string | null
}

export interface TransmissionTimeline {
  asOf: string
  allowancePerChild: number
  recallYears: number
  heirType: HeirType
  beneficiaries: BeneficiaryTimeline[]
  invalidGifts: InvalidTimelineGift[]
  excludedNonOrdinaryCount: number
}

export interface TimelineOptions {
  asOf?: string
  beneficiaryNames?: string[]
  heirType?: HeirType
}

export interface WhatIfInput {
  beneficiaryName: string
  montant: number
  asOf?: string
  heirType?: HeirType
}

export interface WhatIfResult {
  beneficiaryName: string
  heirType: HeirType
  asOf: string
  montant: number
  availableBefore: number
  availableAfter: number
  droits: number
  droitsTotal: number
  abattementApplied: number
  assietteTaxable: number
  newGiftReleaseDate: string
  nextReleaseDate: string | null
  nextReleaseAmount: number
  nextFullAllowanceDate: string | null
  unsupportedReason?: string
}

interface NormalizedOrdinaryGift {
  id: string
  beneficiaryName: string
  beneficiaryKey: string
  giftDate: string
  montant: number
  droitsPayes: number
}

interface NormalizationResult {
  ordinary: NormalizedOrdinaryGift[]
  invalidGifts: InvalidTimelineGift[]
  excludedNonOrdinaryCount: number
}

/** Local calendar date (YYYY-MM-DD) so the timeline follows the user's day. */
export function getTodayIso(reference: Date = new Date()): string {
  const year = reference.getFullYear()
  const month = String(reference.getMonth() + 1).padStart(2, '0')
  const day = String(reference.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

/** Add calendar years to an ISO date, clamping 29 February to 28 February. */
export function addYearsIso(value: string, years: number): string {
  const [year, month, day] = value.split('-').map(Number)
  const targetYear = year + years
  const lastDayOfMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate()
  const clampedDay = Math.min(day, lastDayOfMonth)
  return `${String(targetYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`
}

function resolveAsOf(asOf?: string): string {
  return asOf && isValidIsoDate(asOf) ? asOf : getTodayIso()
}

function normalizeBeneficiaryKey(name: string): string {
  return name.trim().toLocaleLowerCase('fr-FR')
}

function normalizeGifts(gifts: TimelineGift[], asOf: string): NormalizationResult {
  const ordinary: NormalizedOrdinaryGift[] = []
  const invalidGifts: InvalidTimelineGift[] = []
  let excludedNonOrdinaryCount = 0

  for (const gift of gifts) {
    const beneficiaryName = typeof gift.beneficiaryName === 'string' ? gift.beneficiaryName.trim() : ''
    const regime = gift.regime ?? 'ordinaire'
    const flagInvalid = (reason: string) => {
      invalidGifts.push({
        id: typeof gift.id === 'string' ? gift.id : '',
        beneficiaryName: beneficiaryName || 'Bénéficiaire non renseigné',
        reason,
      })
    }

    if (!beneficiaryName) {
      flagInvalid('Bénéficiaire manquant.')
      continue
    }
    if (!isValidIsoDate(gift.giftDate)) {
      flagInvalid('Date du don invalide.')
      continue
    }
    if (gift.giftDate > asOf) {
      flagInvalid('Date du don postérieure à la date de référence.')
      continue
    }
    if (typeof gift.montant !== 'number' || !Number.isFinite(gift.montant) || gift.montant <= 0) {
      flagInvalid('Montant du don invalide.')
      continue
    }
    if (!(KNOWN_REGIMES as readonly string[]).includes(regime)) {
      flagInvalid('Régime du don à préciser.')
      continue
    }
    if (regime !== 'ordinaire') {
      const droitsPayes = gift.droitsPayes
      if (droitsPayes !== null && (typeof droitsPayes !== 'number' || !Number.isFinite(droitsPayes) || droitsPayes < 0)) {
        flagInvalid('Droits payés invalides.')
      } else {
        excludedNonOrdinaryCount += 1
      }
      continue
    }
    const droitsPayes = gift.droitsPayes
    if (typeof droitsPayes !== 'number' || !Number.isFinite(droitsPayes) || droitsPayes < 0) {
      flagInvalid('Droits payés manquants ou invalides.')
      continue
    }

    ordinary.push({
      id: typeof gift.id === 'string' ? gift.id : '',
      beneficiaryName,
      beneficiaryKey: normalizeBeneficiaryKey(beneficiaryName),
      giftDate: gift.giftDate,
      montant: gift.montant,
      droitsPayes,
    })
  }

  return { ordinary, invalidGifts, excludedNonOrdinaryCount }
}

function buildBeneficiaryTimeline(
  beneficiaryName: string,
  gifts: NormalizedOrdinaryGift[],
  asOf: string,
  allowance: number,
): BeneficiaryTimeline {
  const sorted = [...gifts].sort((a, b) => a.giftDate.localeCompare(b.giftDate) || a.id.localeCompare(b.id))
  const releasedSlices: TimelineSlice[] = []
  const activeGifts: Array<NormalizedOrdinaryGift & { releaseDate: string }> = []

  for (const gift of sorted) {
    const releaseDate = addYearsIso(gift.giftDate, DONATION_RECALL_YEARS)
    if (releaseDate <= asOf) {
      releasedSlices.push({
        id: gift.id,
        giftDate: gift.giftDate,
        montant: gift.montant,
        droitsPayes: gift.droitsPayes,
        releaseDate,
        allowanceUsed: 0,
        isActive: false,
      })
    } else {
      activeGifts.push({ ...gift, releaseDate })
    }
  }

  let remainingAllowance = allowance
  const activeSlices: TimelineSlice[] = activeGifts.map((gift) => {
    const allowanceUsed = Math.min(remainingAllowance, gift.montant)
    remainingAllowance -= allowanceUsed
    return {
      id: gift.id,
      giftDate: gift.giftDate,
      montant: gift.montant,
      droitsPayes: gift.droitsPayes,
      releaseDate: gift.releaseDate,
      allowanceUsed,
      isActive: true,
    }
  })

  const totalRecalled = activeGifts.reduce((sum, gift) => sum + gift.montant, 0)
  const usedAmount = Math.min(allowance, totalRecalled)
  const availableNow = allowance - usedAmount

  const distinctReleaseDates = [...new Set(activeSlices.map((slice) => slice.releaseDate))].sort()
  let nextReleaseDate: string | null = null
  let nextReleaseAmount = 0
  for (const releaseDate of distinctReleaseDates) {
    const remainingAfter = activeSlices
      .filter((slice) => slice.releaseDate > releaseDate)
      .reduce((sum, slice) => sum + slice.montant, 0)
    const availableAfter = Math.max(0, allowance - remainingAfter)
    if (availableAfter > availableNow) {
      nextReleaseDate = releaseDate
      nextReleaseAmount = availableAfter - availableNow
      break
    }
  }

  return {
    beneficiaryName,
    allowance,
    activeSlices,
    releasedSlices,
    totalRecalled,
    usedAmount,
    availableNow,
    usedPercent: allowance > 0 ? Math.min(100, (usedAmount / allowance) * 100) : 0,
    nextReleaseDate,
    nextReleaseAmount,
    nextFullAllowanceDate: distinctReleaseDates.length > 0
      ? distinctReleaseDates[distinctReleaseDates.length - 1]
      : null,
  }
}

export function buildTransmissionTimeline(
  gifts: TimelineGift[],
  options: TimelineOptions = {},
): TransmissionTimeline {
  const asOf = resolveAsOf(options.asOf)
  const heirType = options.heirType ?? 'enfant'
  const allowance = ABATTEMENTS_DONATION[heirType] ?? ABATTEMENTS_DONATION.autre
  const normalized = normalizeGifts(gifts, asOf)

  const beneficiaryNames = new Map<string, string>()
  for (const name of options.beneficiaryNames ?? []) {
    if (typeof name !== 'string') continue
    const trimmed = name.trim()
    if (!trimmed) continue
    const key = normalizeBeneficiaryKey(trimmed)
    if (!beneficiaryNames.has(key)) beneficiaryNames.set(key, trimmed)
  }
  for (const gift of normalized.ordinary) {
    if (!beneficiaryNames.has(gift.beneficiaryKey)) {
      beneficiaryNames.set(gift.beneficiaryKey, gift.beneficiaryName)
    }
  }

  const beneficiaries = [...beneficiaryNames.entries()].map(([key, name]) =>
    buildBeneficiaryTimeline(
      name,
      normalized.ordinary.filter((gift) => gift.beneficiaryKey === key),
      asOf,
      allowance,
    ),
  )

  return {
    asOf,
    allowancePerChild: allowance,
    recallYears: DONATION_RECALL_YEARS,
    heirType,
    beneficiaries,
    invalidGifts: normalized.invalidGifts,
    excludedNonOrdinaryCount: normalized.excludedNonOrdinaryCount,
  }
}

export function simulateWhatIfGift(gifts: TimelineGift[], input: WhatIfInput): WhatIfResult {
  const asOf = resolveAsOf(input.asOf)
  const heirType = input.heirType ?? 'enfant'
  const beneficiaryName = typeof input.beneficiaryName === 'string' ? input.beneficiaryName.trim() : ''
  const beneficiaryKey = normalizeBeneficiaryKey(beneficiaryName)
  const montant = input.montant
  const newGiftReleaseDate = asOf && isValidIsoDate(asOf)
    ? addYearsIso(asOf, DONATION_RECALL_YEARS)
    : addYearsIso(getTodayIso(), DONATION_RECALL_YEARS)

  const base: WhatIfResult = {
    beneficiaryName: beneficiaryName || 'Bénéficiaire non renseigné',
    heirType,
    asOf,
    montant,
    availableBefore: 0,
    availableAfter: 0,
    droits: 0,
    droitsTotal: 0,
    abattementApplied: 0,
    assietteTaxable: 0,
    newGiftReleaseDate,
    nextReleaseDate: null,
    nextReleaseAmount: 0,
    nextFullAllowanceDate: null,
  }

  if (!beneficiaryName) {
    return { ...base, unsupportedReason: 'Bénéficiaire requis.' }
  }
  if (typeof montant !== 'number' || !Number.isFinite(montant) || montant < 0) {
    return { ...base, unsupportedReason: 'Montant du don invalide.' }
  }

  const normalized = normalizeGifts(gifts, asOf)
  const invalidForBeneficiary = normalized.invalidGifts.some(
    (gift) => normalizeBeneficiaryKey(gift.beneficiaryName) === beneficiaryKey,
  )
  if (invalidForBeneficiary) {
    return {
      ...base,
      unsupportedReason: 'Certains dons enregistrés pour ce bénéficiaire sont incomplets ou invalides. Corrigez-les avant de simuler.',
    }
  }

  const allowance = ABATTEMENTS_DONATION[heirType] ?? ABATTEMENTS_DONATION.autre
  const currentTimeline = buildTransmissionTimeline(gifts, {
    asOf,
    beneficiaryNames: [beneficiaryName],
    heirType,
  })
  const currentLane = currentTimeline.beneficiaries.find(
    (lane) => normalizeBeneficiaryKey(lane.beneficiaryName) === beneficiaryKey,
  )
  const availableBefore = currentLane?.availableNow ?? allowance

  if (montant === 0) {
    return {
      ...base,
      availableBefore,
      availableAfter: availableBefore,
      nextReleaseDate: currentLane?.nextReleaseDate ?? null,
      nextReleaseAmount: currentLane?.nextReleaseAmount ?? 0,
      nextFullAllowanceDate: currentLane?.nextFullAllowanceDate ?? null,
    }
  }

  const beneficiaryGifts = normalized.ordinary.filter((gift) => gift.beneficiaryKey === beneficiaryKey)
  if (beneficiaryGifts.some((gift) => gift.giftDate === asOf)) {
    return {
      ...base,
      availableBefore,
      unsupportedReason: "Un don est déjà enregistré aujourd'hui pour ce bénéficiaire. Additionnez les montants ou modifiez la date du don enregistré pour simuler un nouveau don le même jour.",
    }
  }

  const priorDonations: PriorDonation[] = beneficiaryGifts.map((gift) => ({
    regime: 'ordinaire',
    date: gift.giftDate,
    montant: gift.montant,
    droitsPayes: gift.droitsPayes,
  }))

  const donationResult = computeDonation({
    montant,
    type: heirType,
    count: 1,
    dateDon: asOf,
    donationsAnterieures: priorDonations,
  })
  if (donationResult.unsupportedReason) {
    return { ...base, availableBefore, unsupportedReason: donationResult.unsupportedReason }
  }

  const projectedGifts: TimelineGift[] = [
    ...gifts,
    {
      id: '__simulation__',
      beneficiaryName,
      giftDate: asOf,
      montant,
      droitsPayes: 0,
      regime: 'ordinaire',
    },
  ]
  const projected = buildTransmissionTimeline(projectedGifts, {
    asOf,
    beneficiaryNames: [beneficiaryName],
    heirType,
  })
  const projectedLane = projected.beneficiaries.find(
    (lane) => normalizeBeneficiaryKey(lane.beneficiaryName) === beneficiaryKey,
  )

  return {
    ...base,
    availableBefore,
    availableAfter: projectedLane?.availableNow ?? Math.max(0, availableBefore - montant),
    droits: donationResult.droits,
    droitsTotal: donationResult.droitsTotal,
    abattementApplied: donationResult.abattement,
    assietteTaxable: donationResult.assietteTaxable,
    nextReleaseDate: projectedLane?.nextReleaseDate ?? null,
    nextReleaseAmount: projectedLane?.nextReleaseAmount ?? 0,
    nextFullAllowanceDate: projectedLane?.nextFullAllowanceDate ?? null,
  }
}
