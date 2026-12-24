import type { VercelRequest, VercelResponse } from '@vercel/node'
import { computeSuccession, type HeirType, type PriorDonation, type SuccessionInput } from '../_lib/tax-engine.js'

const HEIR_TYPES: readonly HeirType[] = ['enfant', 'petit_enfant', 'arriere_petit_enfant', 'frere_soeur', 'neveu_niece', 'autre']
const DONATION_REGIMES = ['ordinaire', '790G', '790Abis', 'inconnu'] as const

function isPriorDonation(value: unknown): value is PriorDonation {
  if (!value || typeof value !== 'object') return false
  const donation = value as Record<string, unknown>
  return typeof donation.regime === 'string' && DONATION_REGIMES.includes(donation.regime as typeof DONATION_REGIMES[number])
    && typeof donation.date === 'string'
    && typeof donation.montant === 'number' && Number.isFinite(donation.montant) && donation.montant > 0
    && (donation.droitsPayes === null || (typeof donation.droitsPayes === 'number' && Number.isFinite(donation.droitsPayes) && donation.droitsPayes >= 0))
}

function isHistoryMatrix(value: unknown): value is PriorDonation[][] {
  return Array.isArray(value) && value.length <= 100
    && value.every(history => Array.isArray(history) && history.length <= 100 && history.every(isPriorDonation))
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Données de simulation invalides.' })
  }

  const {
    montant,
    dateReference,
    hasConjoint = false,
    nbEnfants = 0,
    nbEnfantsHandicapes = 0,
    enfantsHandicapes,
    donationsAnterieuresEnfants,
    allChildrenCommon = false,
    conjointOption = 'pleine_propriete',
    conjointAge = 65,
    otherHeirs = [],
  } = body

  if (typeof montant !== 'number' || !Number.isFinite(montant) || montant <= 0 || montant > 1_000_000_000_000) {
    return res.status(400).json({ error: 'Le montant doit être un nombre positif valide.' })
  }
  if (dateReference !== undefined) {
    if (typeof dateReference !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateReference)) return res.status(400).json({ error: 'Date de référence invalide.' })
    const parsedDateReference = new Date(`${dateReference}T00:00:00.000Z`)
    if (Number.isNaN(parsedDateReference.getTime()) || parsedDateReference.toISOString().slice(0, 10) !== dateReference || dateReference > new Date().toISOString().slice(0, 10)) return res.status(400).json({ error: 'La date de référence doit être valide et ne pas se situer dans le futur.' })
  }
  if (typeof hasConjoint !== 'boolean') return res.status(400).json({ error: 'Situation familiale invalide.' })
  if (typeof nbEnfants !== 'number' || !Number.isInteger(nbEnfants) || nbEnfants < 0 || nbEnfants > 100) return res.status(400).json({ error: 'Nombre d’enfants invalide.' })
  if (typeof nbEnfantsHandicapes !== 'number' || !Number.isInteger(nbEnfantsHandicapes) || nbEnfantsHandicapes < 0 || nbEnfantsHandicapes > nbEnfants) return res.status(400).json({ error: 'Nombre d’enfants bénéficiaires de l’abattement handicap invalide.' })
  if (enfantsHandicapes !== undefined && (!Array.isArray(enfantsHandicapes) || enfantsHandicapes.length !== nbEnfants || enfantsHandicapes.some(value => typeof value !== 'boolean'))) return res.status(400).json({ error: 'Statut handicap des enfants invalide.' })
  if (typeof allChildrenCommon !== 'boolean') return res.status(400).json({ error: 'Situation des enfants invalide.' })
  if (conjointOption !== 'pleine_propriete' && conjointOption !== 'usufruit') return res.status(400).json({ error: 'Option du conjoint invalide.' })
  if (typeof conjointAge !== 'number' || !Number.isInteger(conjointAge) || conjointAge < 18 || conjointAge > 120) return res.status(400).json({ error: 'Âge du conjoint invalide.' })
  if (donationsAnterieuresEnfants !== undefined && (!isHistoryMatrix(donationsAnterieuresEnfants) || donationsAnterieuresEnfants.length !== nbEnfants)) return res.status(400).json({ error: 'Historique des donations des enfants invalide.' })
  if (!Array.isArray(otherHeirs) || otherHeirs.length > 10 || otherHeirs.some((heir) => {
    if (!heir || typeof heir !== 'object') return true
    const candidate = heir as Record<string, unknown>
    return typeof candidate.type !== 'string' || !HEIR_TYPES.includes(candidate.type as HeirType) ||
      !Number.isInteger(candidate.count) || (candidate.count as number) < 0 || (candidate.count as number) > 100 ||
      (candidate.nbHandicapes !== undefined && (!Number.isInteger(candidate.nbHandicapes) || (candidate.nbHandicapes as number) < 0 || (candidate.nbHandicapes as number) > (candidate.count as number))) ||
      (candidate.donationsAnterieuresParPersonne !== undefined && (!isHistoryMatrix(candidate.donationsAnterieuresParPersonne) || candidate.donationsAnterieuresParPersonne.length !== candidate.count)) ||
      (candidate.frereSoeurExoneration !== undefined && !['oui', 'non', 'incertain'].includes(candidate.frereSoeurExoneration as string))
  })) return res.status(400).json({ error: 'Liste des héritiers invalide.' })

  const input: SuccessionInput = {
    montant,
    ...(dateReference !== undefined ? { dateReference: dateReference as string } : {}),
    hasConjoint,
    nbEnfants,
    nbEnfantsHandicapes,
    ...(enfantsHandicapes !== undefined ? { enfantsHandicapes: enfantsHandicapes as boolean[] } : {}),
    ...(donationsAnterieuresEnfants !== undefined ? { donationsAnterieuresEnfants } : {}),
    allChildrenCommon,
    conjointOption,
    conjointAge,
    otherHeirs: otherHeirs.map((h) => {
      const heir = h as { type: HeirType; count: number }
      const source = h as { nbHandicapes?: number; frereSoeurExoneration?: 'oui' | 'non' | 'incertain'; donationsAnterieuresParPersonne?: PriorDonation[][] }
      return { type: heir.type, count: heir.count, nbHandicapes: source.nbHandicapes ?? 0, frereSoeurExoneration: source.frereSoeurExoneration, donationsAnterieuresParPersonne: source.donationsAnterieuresParPersonne }
    }),
  }

  const result = computeSuccession(input)

  if (result.unsupportedReason) {
    return res.status(200).json({
      montant: result.montant,
      results: [],
      unsupportedReason: result.unsupportedReason,
    })
  }

  return res.status(200).json({
    montant: result.montant,
    results: result.heirs,
    totalDroits: result.totalDroits,
    netTransmis: result.netTransmis,
    tauxEffectifGlobal: result.tauxEffectifGlobal,
  })
}
