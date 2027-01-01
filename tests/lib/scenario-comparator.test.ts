import { describe, expect, it } from 'vitest'
import {
  computeAssuranceVie,
  computeDemembrement,
  computeDonation,
  computeSuccession,
} from '../../src/lib/tax-engine.js'
import {
  compareAssuranceVieBeforeAfter70,
  compareDonationVsSuccession,
  comparePleineProprieteVsDemembrement,
} from '../../src/lib/scenario-comparator.js'

const REFERENCE_DATE = '2026-01-01'

describe('scenario comparator', () => {
  it('compares donation now and succession later on the same simplified basis', () => {
    const result = compareDonationVsSuccession({
      montant: 300_000,
      nbEnfants: 2,
      date: REFERENCE_DATE,
    })

    const donation = computeDonation({
      montant: 300_000,
      type: 'enfant',
      count: 2,
      dateDon: REFERENCE_DATE,
    })
    const succession = computeSuccession({
      montant: 300_000,
      dateReference: REFERENCE_DATE,
      hasConjoint: false,
      nbEnfants: 2,
      allChildrenCommon: false,
      conjointOption: 'pleine_propriete',
      conjointAge: 70,
      otherHeirs: [],
    })

    expect(result.unsupportedReason).toBeUndefined()
    expect(result.scenarios.map((scenario) => scenario.id)).toEqual(['donation_now', 'succession_later'])
    expect(result.scenarios[0].droits).toBe(donation.droitsTotal)
    expect(result.scenarios[1].droits).toBe(succession.totalDroits)
    expect(result.differenceDroits).toBe(0)
    expect(result.scenarios[0].netTransmis).toBe(300_000 - donation.droitsTotal)
    expect(result.scenarios[0].netParBeneficiaire).toBe((300_000 - donation.droitsTotal) / 2)
    expect(result.scenarios[1].netParBeneficiaire).toBe(succession.netTransmis / 2)
    expect(result.lecture.some((line) => /même abattement par enfant/.test(line))).toBe(true)
  })

  it('withholds donation/succession comparison when the amount or child count is invalid', () => {
    const zeroAmount = compareDonationVsSuccession({ montant: 0, nbEnfants: 2, date: REFERENCE_DATE })
    expect(zeroAmount.unsupportedReason).toBeTruthy()
    expect(zeroAmount.scenarios).toEqual([])

    const badCount = compareDonationVsSuccession({ montant: 100_000, nbEnfants: 1.5, date: REFERENCE_DATE })
    expect(badCount.unsupportedReason).toBeTruthy()
    expect(badCount.scenarios).toEqual([])
  })

  it('reduces immediate droits with a nue-propriete donation while keeping the usufruit value visible', () => {
    const result = comparePleineProprieteVsDemembrement({
      valeurTotale: 300_000,
      ageDonateur: 60,
      nbEnfants: 2,
      date: REFERENCE_DATE,
    })
    const demembrement = computeDemembrement({ valeurTotale: 300_000, ageUsufruitier: 60 })
    const fullDonation = computeDonation({
      montant: 300_000,
      type: 'enfant',
      count: 2,
      dateDon: REFERENCE_DATE,
    })
    const nueDonation = computeDonation({
      montant: demembrement.nuePropriete.valeur,
      type: 'enfant',
      count: 2,
      dateDon: REFERENCE_DATE,
    })

    expect(result.unsupportedReason).toBeUndefined()
    expect(result.scenarios[0].droits).toBe(fullDonation.droitsTotal)
    expect(result.scenarios[1].droits).toBe(nueDonation.droitsTotal)
    expect(result.scenarios[1].valeurTransmise).toBe(demembrement.nuePropriete.valeur)
    expect(result.differenceDroits).toBe(nueDonation.droitsTotal - fullDonation.droitsTotal)
    expect(result.scenarios[1].droits).toBeLessThan(result.scenarios[0].droits)
    expect(result.lecture.some((line) => /usufruit/.test(line))).toBe(true)
    expect(result.scenarios[1].details.some((detail) => /Usufruit conservé/.test(detail))).toBe(true)
  })

  it('withholds demembrement comparison when the donor age or property value is invalid', () => {
    const badAge = comparePleineProprieteVsDemembrement({
      valeurTotale: 300_000,
      ageDonateur: 12,
      nbEnfants: 1,
      date: REFERENCE_DATE,
    })
    expect(badAge.unsupportedReason).toBeTruthy()
    expect(badAge.scenarios).toEqual([])

    const badValue = comparePleineProprieteVsDemembrement({
      valeurTotale: -1,
      ageDonateur: 60,
      nbEnfants: 1,
      date: REFERENCE_DATE,
    })
    expect(badValue.unsupportedReason).toBeTruthy()
    expect(badValue.scenarios).toEqual([])
  })

  it('shows the assurance-vie abattement gap between primes before and after 70', () => {
    const result = compareAssuranceVieBeforeAfter70({
      capital: 400_000,
      nbBeneficiaires: 2,
    })
    const before = computeAssuranceVie({
      primesAvant70Ans: 400_000,
      primesApres70Ans: 0,
      nbBeneficiaires: 2,
      ageSouscripteur: 65,
    })
    const after = computeAssuranceVie({
      primesAvant70Ans: 0,
      primesApres70Ans: 400_000,
      nbBeneficiaires: 2,
      ageSouscripteur: 75,
    })

    expect(result.unsupportedReason).toBeUndefined()
    expect(result.scenarios[0].droits).toBe(before.droits)
    expect(result.scenarios[1].droits).toBe(after.droits)
    expect(result.differenceDroits).toBe(after.droits - before.droits)
    expect(result.differenceDroits).toBeGreaterThan(0)
    expect(result.scenarios[1].netParBeneficiaire).toBe((400_000 - after.droits) / 2)
    expect(result.lecture.some((line) => /152 500 €/.test(line))).toBe(true)
  })

  it('withholds assurance-vie comparison when the capital or beneficiary count is invalid', () => {
    const badCapital = compareAssuranceVieBeforeAfter70({ capital: 0, nbBeneficiaires: 2 })
    expect(badCapital.unsupportedReason).toBeTruthy()
    expect(badCapital.scenarios).toEqual([])

    const badBeneficiaries = compareAssuranceVieBeforeAfter70({ capital: 100_000, nbBeneficiaires: 0 })
    expect(badBeneficiaries.unsupportedReason).toBeTruthy()
    expect(badBeneficiaries.scenarios).toEqual([])
  })
})
