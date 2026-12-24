import { describe, expect, it } from 'vitest'
import {
  ABATTEMENTS_DONATION,
  ABATTEMENTS_SUCCESSION,
  computeDonation,
  computeSuccession,
} from '../../src/lib/tax-engine.js'

describe('French transmission tax scenarios', () => {
  it('uses the usufruct option only when all children are common', () => {
    const sharedChildren = computeSuccession({
      montant: 1_000_000,
      hasConjoint: true,
      nbEnfants: 1,
      allChildrenCommon: true,
      conjointOption: 'usufruit',
      conjointAge: 65,
      otherHeirs: [],
    })
    expect(sharedChildren.heirs.find((heir) => heir.type === 'conjoint')?.partBrute).toBe(400_000)
    expect(sharedChildren.heirs.find((heir) => heir.type === 'enfant')?.partBrute).toBe(600_000)

    const blendedFamily = computeSuccession({
      montant: 1_000_000,
      hasConjoint: true,
      nbEnfants: 1,
      allChildrenCommon: false,
      conjointOption: 'usufruit',
      conjointAge: 65,
      otherHeirs: [],
    })
    expect(blendedFamily.heirs.find((heir) => heir.type === 'conjoint')?.partBrute).toBe(250_000)
    expect(blendedFamily.heirs.find((heir) => heir.type === 'enfant')?.partBrute).toBe(750_000)
  })

  it('keeps the grandchildren cash-gift exemption separate from succession allowances', () => {
    expect(ABATTEMENTS_SUCCESSION.petit_enfant).toBe(1_594)
    expect(ABATTEMENTS_DONATION.petit_enfant).toBe(31_865)
    expect(computeDonation({ montant: 31_865, type: 'petit_enfant', count: 1 }).droitsTotal).toBe(0)
  })

  it('adds the conditional family cash-gift exemption to the ordinary gift allowance', () => {
    const result = computeDonation({
      montant: 70_000,
      type: 'petit_enfant',
      count: 1,
      donFamilialEligible: true,
    })
    expect(result.abattement).toBe(31_865)
    expect(result.donFamilialExonere).toBe(31_865)
    expect(result.assietteTaxable).toBe(6_270)
  })

  it('subtracts previous use of the family cash-gift exemption for the same pair', () => {
    const result = computeDonation({
      montant: 70_000,
      type: 'petit_enfant',
      count: 1,
      donFamilialEligible: true,
      donFamilialDejaUtilise: 10_000,
    })
    expect(result.donFamilialExonere).toBe(21_865)
    expect(result.assietteTaxable).toBe(16_270)
  })

  it('uses the great-grandchild gift allowance and direct-line rates', () => {
    const result = computeDonation({ montant: 40_000, type: 'arriere_petit_enfant', count: 1 })
    expect(result.abattement).toBe(5_310)
    expect(result.assietteTaxable).toBe(34_690)
    expect(result.droits).toBe(5_132)
  })

  it('applies the direct-line allowance and progressive scale per child', () => {
    const result = computeSuccession({
      montant: 200_000,
      hasConjoint: false,
      nbEnfants: 2,
      allChildrenCommon: false,
      conjointOption: 'pleine_propriete',
      conjointAge: 65,
      otherHeirs: [],
    })
    const children = result.heirs.find((heir) => heir.type === 'enfant')
    expect(children?.partBrute).toBe(100_000)
    expect(children?.assietteTaxable).toBe(0)
    expect(result.totalDroits).toBe(0)
  })

  it('taxes only the amount above a single child’s allowance', () => {
    const result = computeSuccession({
      montant: 200_000,
      hasConjoint: false,
      nbEnfants: 1,
      allChildrenCommon: false,
      conjointOption: 'pleine_propriete',
      conjointAge: 65,
      otherHeirs: [],
    })
    expect(result.heirs.find((heir) => heir.type === 'enfant')?.assietteTaxable).toBe(100_000)
    expect(result.totalDroits).toBe(18_194)
  })

  it('does not invent a spouse share when there are no descendants', () => {
    const result = computeSuccession({
      montant: 500_000,
      hasConjoint: true,
      nbEnfants: 0,
      allChildrenCommon: false,
      conjointOption: 'pleine_propriete',
      conjointAge: 65,
      otherHeirs: [{ type: 'frere_soeur', count: 1 }],
    })

    expect(result.unsupportedReason).toMatch(/ascendants survivants/)
    expect(result.heirs).toEqual([])
  })

  it('withholds an estimate when no supported beneficiary is included', () => {
    const result = computeSuccession({
      montant: 500_000,
      hasConjoint: false,
      nbEnfants: 0,
      allChildrenCommon: false,
      conjointOption: 'pleine_propriete',
      conjointAge: 65,
      otherHeirs: [],
    })

    expect(result.unsupportedReason).toMatch(/Aucun bénéficiaire pris en charge/)
    expect(result.heirs).toEqual([])
    expect(result.totalDroits).toBe(0)
  })
})
