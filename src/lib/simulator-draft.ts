import type { HeirType, PriorDonation } from './tax-engine'

export type SimulatorMode = 'succession' | 'donation'
export type ConjointOption = 'pleine_propriete' | 'usufruit'

export interface OtherHeir {
  id: string
  type: HeirType
  count: number
  nbHandicapes: number
  frereSoeurExoneration: 'oui' | 'non' | 'incertain'
  donationsAnterieuresParPersonne?: PriorDonation[][]
}

export interface SimulatorDraft {
  version: 1
  mode: SimulatorMode
  montantRaw: string
  hasConjoint: boolean
  nbEnfants: number
  nbEnfantsHandicapes: number
  donationsAnterieuresEnfants: PriorDonation[][]
  allChildrenCommon: boolean
  conjointOption: ConjointOption
  conjointAge: number
  otherHeirs: OtherHeir[]
  donationType: HeirType
  donationCount: number
  donationsAnterieuresParDonataire: PriorDonation[][]
  donataireHandicape: boolean
  donataireAbattementHandicapDejaUtilise: number
  donFamilialEligible: boolean
  donFamilialDejaUtilise: number
  donFamilialDonateurAge: number
  donFamilialAgePlusJeuneDonataire: number
  donFamilialMineursEmancipes: boolean
  donFamilialDonateurSansDescendance: boolean
  donA790BisEligible: boolean
  dateDon: string
  dateReferenceSuccession: string
  donA790BisMontantAffecte: number
  donA790BisDejaUtiliseAvecDonateur: number
  donA790BisDejaUtilisePourDonataire: number
}

const HEIR_TYPES: HeirType[] = [
  'conjoint', 'enfant', 'petit_enfant', 'arriere_petit_enfant',
  'frere_soeur', 'neveu_niece', 'autre',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPriorDonation(value: unknown): value is PriorDonation {
  if (!isRecord(value)) return false
  return ['ordinaire', '790G', '790Abis', 'inconnu'].includes(String(value.regime))
    && typeof value.date === 'string'
    && typeof value.montant === 'number'
    && (value.droitsPayes === null || typeof value.droitsPayes === 'number')
}

function isDonationHistoryGrid(value: unknown): value is PriorDonation[][] {
  return Array.isArray(value) && value.every(history => Array.isArray(history) && history.every(isPriorDonation))
}

function isOtherHeir(value: unknown): value is OtherHeir {
  if (!isRecord(value)) return false
  return typeof value.id === 'string'
    && HEIR_TYPES.includes(value.type as HeirType)
    && typeof value.count === 'number'
    && typeof value.nbHandicapes === 'number'
    && ['oui', 'non', 'incertain'].includes(String(value.frereSoeurExoneration))
    && (value.donationsAnterieuresParPersonne === undefined || isDonationHistoryGrid(value.donationsAnterieuresParPersonne))
}

export function parseSimulatorDraft(raw: string): SimulatorDraft | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) return null
    const booleans = [
      'hasConjoint', 'allChildrenCommon', 'donataireHandicape', 'donFamilialEligible',
      'donFamilialMineursEmancipes', 'donFamilialDonateurSansDescendance', 'donA790BisEligible',
    ]
    const numbers = [
      'nbEnfants', 'nbEnfantsHandicapes', 'conjointAge', 'donationCount',
      'donataireAbattementHandicapDejaUtilise', 'donFamilialDejaUtilise', 'donFamilialDonateurAge',
      'donFamilialAgePlusJeuneDonataire', 'donA790BisMontantAffecte',
      'donA790BisDejaUtiliseAvecDonateur', 'donA790BisDejaUtilisePourDonataire',
    ]

    if (value.version !== 1
      || (value.mode !== 'succession' && value.mode !== 'donation')
      || typeof value.montantRaw !== 'string'
      || booleans.some(key => typeof value[key] !== 'boolean')
      || numbers.some(key => typeof value[key] !== 'number' || !Number.isFinite(value[key]))
      || (value.conjointOption !== 'pleine_propriete' && value.conjointOption !== 'usufruit')
      || !HEIR_TYPES.includes(value.donationType as HeirType)
      || !Array.isArray(value.otherHeirs) || !value.otherHeirs.every(isOtherHeir)
      || !isDonationHistoryGrid(value.donationsAnterieuresEnfants)
      || !isDonationHistoryGrid(value.donationsAnterieuresParDonataire)
      || typeof value.dateDon !== 'string'
      || typeof value.dateReferenceSuccession !== 'string') {
      return null
    }

    return value as unknown as SimulatorDraft
  } catch {
    return null
  }
}
