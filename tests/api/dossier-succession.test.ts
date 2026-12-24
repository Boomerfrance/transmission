import { describe, expect, it } from 'vitest'
import { buildDossierSuccessionInput, dossierHeirType } from '../../src/lib/dossier-succession.js'
import { computeSuccession } from '../../src/lib/tax-engine.js'

describe('notary dossier succession scenarios', () => {
  it('classifies the family tree relationship values handled by the simulator', () => {
    expect(dossierHeirType('Fils')).toBe('enfant')
    expect(dossierHeirType('Fille')).toBe('enfant')
    expect(dossierHeirType('Petit-fils')).toBe('petit_enfant')
    expect(dossierHeirType('Petite-fille')).toBe('petit_enfant')
    expect(dossierHeirType('Frère')).toBe('frere_soeur')
    expect(dossierHeirType('Sœur')).toBe('frere_soeur')
    expect(dossierHeirType('Neveu')).toBe('neveu_niece')
    expect(dossierHeirType('Nièce')).toBe('neveu_niece')
    expect(dossierHeirType('Autre')).toBe('autre')
    expect(dossierHeirType('Mère')).toBeNull()
  })

  it('passes separate histories and exemption declarations for selected beneficiaries', () => {
    const input = buildDossierSuccessionInput({
      montant: 300_000,
      dateReference: '2026-01-01',
      members: [
        { id: 'sister', relationship: 'Sœur' },
        { id: 'nephew', relationship: 'Neveu' },
        { id: 'mother', relationship: 'Mère' },
      ],
      childHistories: [],
      childDisability: [],
      includedOtherHeirs: { sister: true, nephew: true, mother: true },
      otherHeirHistories: {
        sister: [{ regime: 'ordinaire', date: '2020-01-01', montant: 20_000, droitsPayes: 0 }],
        nephew: [{ regime: 'ordinaire', date: '2021-01-01', montant: 10_000, droitsPayes: 0 }],
      },
      otherHeirDisability: { nephew: true },
      otherHeirExemption: { sister: 'non' },
    })

    expect(input.nbEnfants).toBe(0)
    expect(input.otherHeirs).toEqual([
      {
        type: 'frere_soeur',
        count: 1,
        nbHandicapes: 0,
        donationsAnterieuresParPersonne: [[{ regime: 'ordinaire', date: '2020-01-01', montant: 20_000, droitsPayes: 0 }]],
        frereSoeurExoneration: 'non',
      },
      {
        type: 'neveu_niece',
        count: 1,
        nbHandicapes: 1,
        donationsAnterieuresParPersonne: [[{ regime: 'ordinaire', date: '2021-01-01', montant: 10_000, droitsPayes: 0 }]],
      },
    ])

    const result = computeSuccession(input)
    expect(result.unsupportedReason).toBeUndefined()
    expect(result.heirs.map(heir => heir.partBrute)).toEqual([150_000, 150_000])
  })

  it('keeps the estimate unavailable while a selected sibling exemption is uncertain', () => {
    const input = buildDossierSuccessionInput({
      montant: 100_000,
      dateReference: '2026-01-01',
      members: [{ id: 'sister', relationship: 'Sœur' }],
      childHistories: [],
      childDisability: [],
      includedOtherHeirs: { sister: true },
      otherHeirHistories: {},
      otherHeirDisability: {},
      otherHeirExemption: {},
    })

    expect(computeSuccession(input).unsupportedReason).toMatch(/exonération d’un frère ou d’une sœur/)
  })
})
