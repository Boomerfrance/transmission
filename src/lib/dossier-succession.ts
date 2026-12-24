import type { HeirType, PriorDonation, SuccessionInput } from './tax-engine'

export interface DossierMemberForSuccession {
  id: string
  relationship: string
}

export interface DossierSuccessionScenario {
  montant: number
  dateReference: string
  members: readonly DossierMemberForSuccession[]
  childHistories: readonly PriorDonation[][]
  childDisability: readonly boolean[]
  includedOtherHeirs: Readonly<Record<string, boolean>>
  otherHeirHistories: Readonly<Record<string, PriorDonation[]>>
  otherHeirDisability: Readonly<Record<string, boolean>>
  otherHeirExemption: Readonly<Record<string, 'oui' | 'non' | 'incertain'>>
}

export function dossierHeirType(relationship: string): HeirType | null {
  const normalized = relationship.toLocaleLowerCase('fr-FR').replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '')
  if (['conjoint', 'conjointe'].includes(normalized)) return 'conjoint'
  if (['fils', 'fille', 'enfant'].includes(normalized)) return 'enfant'
  if (['petitfils', 'petitefille', 'petitenfant'].includes(normalized)) return 'petit_enfant'
  if (['arrierepetitfils', 'arrierepetitefille', 'arrierepetitenfant'].includes(normalized)) return 'arriere_petit_enfant'
  if (['frere', 'soeur', 'freresoeur'].includes(normalized)) return 'frere_soeur'
  if (['neveu', 'niece', 'neveuniece'].includes(normalized)) return 'neveu_niece'
  if (['autre', 'autrepersonne'].includes(normalized)) return 'autre'
  return null
}

export function buildDossierSuccessionInput(scenario: DossierSuccessionScenario): SuccessionInput {
  const children = scenario.members.filter(member => dossierHeirType(member.relationship) === 'enfant')
  const otherHeirs = scenario.members.flatMap(member => {
    const type = dossierHeirType(member.relationship)
    if (!type || type === 'conjoint' || type === 'enfant' || !scenario.includedOtherHeirs[member.id]) return []

    return [{
      type,
      count: 1,
      nbHandicapes: scenario.otherHeirDisability[member.id] ? 1 : 0,
      donationsAnterieuresParPersonne: [scenario.otherHeirHistories[member.id] ?? []],
      ...(type === 'frere_soeur' ? { frereSoeurExoneration: scenario.otherHeirExemption[member.id] ?? 'incertain' as const } : {}),
    }]
  })
  const childrenHandicapStatus = children.map((_, index) => scenario.childDisability[index] ?? false)

  return {
    montant: scenario.montant,
    dateReference: scenario.dateReference,
    hasConjoint: scenario.members.some(member => dossierHeirType(member.relationship) === 'conjoint'),
    nbEnfants: children.length,
    nbEnfantsHandicapes: childrenHandicapStatus.filter(Boolean).length,
    enfantsHandicapes: childrenHandicapStatus,
    donationsAnterieuresEnfants: children.map((_, index) => scenario.childHistories[index] ?? []),
    // The family tree does not record enough parentage to assume all children are common.
    allChildrenCommon: false,
    conjointOption: 'pleine_propriete',
    conjointAge: 65,
    otherHeirs,
  }
}
