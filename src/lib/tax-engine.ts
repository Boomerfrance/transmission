/**
 * French Inheritance & Donation Tax Engine
 * Shared library for simulator, API, and PDF export
 * Barèmes applicables au 30 décembre 2026. Verify against official sources
 * before relying on estimates; prior-gift recall, family shares, and legal
 * allocation exceptions are simplified and depend on declared data.
 */

export const TAX_RULES_VERIFIED_AT = '30 décembre 2026'

export type HeirType =
  | 'conjoint'
  | 'enfant'
  | 'petit_enfant'
  | 'arriere_petit_enfant'
  | 'frere_soeur'
  | 'neveu_niece'
  | 'autre'

export interface HeirTaxResult {
  type: HeirType
  label: string
  partBrute: number
  abattement: number
  abattementHandicap?: number
  assietteTaxable: number
  droits: number
  tauxEffectif: number
  count: number
  droitsTotal: number
  exonereFrereSoeur?: boolean
}

export interface SuccessionResult {
  montant: number
  heirs: HeirTaxResult[]
  totalDroits: number
  netTransmis: number
  tauxEffectifGlobal: number
  unsupportedReason?: string
}

export interface DonationResult {
  montant: number
  type: HeirType
  count: number
  abattement: number
  abattementHandicap: number
  donFamilialExonere: number
  donFamilialA790BisExonere: number
  assietteTaxable: number
  droits: number
  tauxEffectif: number
  droitsTotal: number
  unsupportedReason?: string
}

// ──────────────────────────────────────────────────────────────
// Current allowances and rates (not automatically indexed annually)
// ──────────────────────────────────────────────────────────────

export const ABATTEMENTS_SUCCESSION: Record<HeirType, number> = {
  conjoint: 0,           // Exonéré (art. 796-0 bis CGI)
  enfant: 100_000,
  // The €31,865 figure is a conditional cash-gift exemption, not a general
  // succession allowance. Representation cases require a separate calculation.
  petit_enfant: 1_594,
  arriere_petit_enfant: 1_594,
  frere_soeur: 15_932,
  neveu_niece: 7_967,
  autre: 1_594,
}

export const ABATTEMENTS_DONATION: Record<HeirType, number> = {
  conjoint: 80_724,
  enfant: 100_000,
  petit_enfant: 31_865,
  arriere_petit_enfant: 5_310,
  frere_soeur: 15_932,
  neveu_niece: 7_967,
  autre: 1_594,
}

export const BAREME_LIGNE_DIRECTE = [
  { seuil: 8_072, taux: 0.05 },
  { seuil: 12_109, taux: 0.10 },
  { seuil: 15_932, taux: 0.15 },
  { seuil: 552_324, taux: 0.20 },
  { seuil: 902_838, taux: 0.30 },
  { seuil: 1_805_677, taux: 0.40 },
  { seuil: Infinity, taux: 0.45 },
] as const

// CGI article 777, table II: gifts between spouses and PACS partners use
// different lower brackets from gifts in the direct line.
export const BAREME_CONJOINT_DONATION = [
  { seuil: 8_072, taux: 0.05 },
  { seuil: 15_932, taux: 0.10 },
  { seuil: 31_865, taux: 0.15 },
  { seuil: 552_324, taux: 0.20 },
  { seuil: 902_838, taux: 0.30 },
  { seuil: 1_805_677, taux: 0.40 },
  { seuil: Infinity, taux: 0.45 },
] as const

export const BAREME_FRERE_SOEUR = [
  { seuil: 24_430, taux: 0.35 },
  { seuil: Infinity, taux: 0.45 },
] as const

// Usufruit selon l'âge du donataire (art. 669 CGI)
export const USUFRUIT_BY_AGE: readonly [number, number][] = [
  [20, 0.90], [30, 0.80], [40, 0.70], [50, 0.60],
  [60, 0.50], [70, 0.40], [80, 0.30], [90, 0.20],
  [Infinity, 0.10],
] as const

export const HEIR_LABELS: Record<HeirType, string> = {
  conjoint: 'Conjoint / Partenaire PACS',
  enfant: 'Enfant',
  petit_enfant: 'Petit-enfant',
  arriere_petit_enfant: 'Arrière-petit-enfant',
  frere_soeur: 'Frère / Sœur',
  neveu_niece: 'Neveu / Nièce',
  autre: 'Autre personne',
}

// ──────────────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────────────

function applyBareme(
  assiette: number,
  bareme: readonly { seuil: number; taux: number }[]
): number {
  let restant = assiette
  let droits = 0
  let prevSeuil = 0
  for (const { seuil, taux } of bareme) {
    const tranche = Math.min(restant, seuil - prevSeuil)
    if (tranche <= 0) break
    droits += tranche * taux
    restant -= tranche
    prevSeuil = seuil
  }
  // Apply the tariff first, then round the resulting duty to the nearest euro.
  return Math.round(droits)
}

export function getUsufruitRate(age: number): number {
  for (const [maxAge, rate] of USUFRUIT_BY_AGE) {
    if (age <= maxAge) return rate
  }
  return 0.10
}

export function getNueProprieteRate(age: number): number {
  return 1 - getUsufruitRate(age)
}

// ──────────────────────────────────────────────────────────────
// SUCCESSION CALCULATION
// ──────────────────────────────────────────────────────────────

export interface SuccessionInput {
  montant: number
  dateReference?: string
  hasConjoint: boolean
  nbEnfants: number
  allChildrenCommon: boolean
  conjointOption: 'pleine_propriete' | 'usufruit'
  conjointAge: number
  nbEnfantsHandicapes?: number
  enfantsHandicapes?: boolean[]
  donationsAnterieuresEnfants?: PriorDonation[][]
  otherHeirs: {
    type: HeirType
    count: number
    nbHandicapes?: number
    donationsAnterieuresParPersonne?: PriorDonation[][]
    frereSoeurExoneration?: 'oui' | 'non' | 'incertain'
  }[]
}

function computeHeirTax(
  partBrute: number,
  type: HeirType,
  abattements: Record<HeirType, number>,
  frereSoeurExonere = false,
  handicape = false,
  donationsAnterieures: PriorDonation[] = [],
): Omit<HeirTaxResult, 'type' | 'label' | 'count' | 'droitsTotal'> {
  if (type === 'conjoint') {
    return {
      partBrute,
      abattement: partBrute,
      assietteTaxable: 0,
      droits: 0,
      tauxEffectif: 0,
      abattementHandicap: 0,
    }
  }

  if (type === 'frere_soeur' && frereSoeurExonere) {
    return {
      partBrute,
      abattement: partBrute,
      assietteTaxable: 0,
      droits: 0,
      tauxEffectif: 0,
      exonereFrereSoeur: true,
    }
  }

  const abattementLegal = abattements[type] ?? ABATTEMENTS_SUCCESSION.autre
  const abattement = Math.min(partBrute, Math.max(0, abattementLegal - donationsAnterieures.reduce((sum, gift) => sum + (gift.regime === 'ordinaire' ? gift.montant : 0), 0)))
  const donsOrdinaires = donationsAnterieures.filter(gift => gift.regime === 'ordinaire')
  const totalDons = donsOrdinaires.reduce((sum, gift) => sum + gift.montant, 0)
  const abattementHandicapDisponible = handicape
    ? Math.max(0, 159_325 - Math.max(0, totalDons - abattementLegal))
    : 0
  const abattementHandicap = Math.min(abattementHandicapDisponible, Math.max(0, partBrute - abattement))
  const assietteCumulee = Math.max(0, totalDons + partBrute - abattementLegal - (handicape ? 159_325 : 0))
  const assietteAnterieure = Math.max(0, totalDons - abattementLegal - (handicape ? 159_325 : 0))
  const assietteTaxable = donsOrdinaires.length > 0
    ? Math.max(0, assietteCumulee - assietteAnterieure)
    : Math.max(0, partBrute - abattement - abattementHandicap)

  const droitsSurAssiette = (assiette: number) => {
    if (type === 'enfant' || type === 'petit_enfant' || type === 'arriere_petit_enfant') return applyBareme(assiette, BAREME_LIGNE_DIRECTE)
    if (type === 'frere_soeur') return applyBareme(assiette, BAREME_FRERE_SOEUR)
    if (type === 'neveu_niece') return Math.round(assiette * 0.55)
    return Math.round(assiette * 0.60)
  }
  const droits = Math.max(0, droitsSurAssiette(assietteCumulee) - donsOrdinaires.reduce((sum, gift) => sum + (gift.droitsPayes ?? 0), 0))

  return {
    partBrute,
    abattement,
    assietteTaxable,
    droits,
    tauxEffectif: partBrute > 0 ? (droits / partBrute) * 100 : 0,
    abattementHandicap,
  }
}

export function computeSuccession(input: SuccessionInput): SuccessionResult {
  const {
    montant,
    dateReference,
    hasConjoint,
    nbEnfants,
    allChildrenCommon,
    conjointOption,
    conjointAge,
    nbEnfantsHandicapes = 0,
    enfantsHandicapes,
    donationsAnterieuresEnfants,
    otherHeirs,
  } = input

  if (montant <= 0) {
    return {
      montant,
      heirs: [],
      totalDroits: 0,
      netTransmis: 0,
      tauxEffectifGlobal: 0,
    }
  }

  const dateReferenceValue = dateReference ?? new Date().toISOString().slice(0, 10)
  const parsedDateReference = /^\d{4}-\d{2}-\d{2}$/.test(dateReferenceValue)
    ? new Date(`${dateReferenceValue}T00:00:00.000Z`)
    : null
  const today = new Date().toISOString().slice(0, 10)
  if (!parsedDateReference || Number.isNaN(parsedDateReference.getTime()) || parsedDateReference.toISOString().slice(0, 10) !== dateReferenceValue || dateReferenceValue > today) {
    return { montant, heirs: [], totalDroits: 0, netTransmis: montant, tauxEffectifGlobal: 0, unsupportedReason: 'La date de référence doit être une date valide qui n’est pas dans le futur.' }
  }

  if (donationsAnterieuresEnfants && donationsAnterieuresEnfants.length !== nbEnfants) {
    return { montant, heirs: [], totalDroits: 0, netTransmis: montant, tauxEffectifGlobal: 0, unsupportedReason: 'L’historique doit être renseigné séparément pour chaque enfant.' }
  }
  if (!hasConjoint && nbEnfants === 0 && !otherHeirs.some(heir => heir.count > 0)) {
    return {
      montant,
      heirs: [],
      totalDroits: 0,
      netTransmis: montant,
      tauxEffectifGlobal: 0,
      unsupportedReason: 'Aucun bénéficiaire pris en charge n’est renseigné. Ajoutez un bénéficiaire au scénario ou faites établir la dévolution par un notaire.',
    }
  }
  if (enfantsHandicapes && (enfantsHandicapes.length !== nbEnfants || enfantsHandicapes.some(value => typeof value !== 'boolean'))) {
    return { montant, heirs: [], totalDroits: 0, netTransmis: montant, tauxEffectifGlobal: 0, unsupportedReason: 'Le statut déclaré des enfants ne correspond pas au nombre de bénéficiaires.' }
  }
  if (otherHeirs.some(heir => heir.donationsAnterieuresParPersonne && heir.donationsAnterieuresParPersonne.length !== heir.count)) {
    return { montant, heirs: [], totalDroits: 0, netTransmis: montant, tauxEffectifGlobal: 0, unsupportedReason: 'L’historique doit être renseigné séparément pour chaque autre héritier.' }
  }
  const allHistories = [
    ...(donationsAnterieuresEnfants ?? []).flat(),
    ...otherHeirs.flatMap(heir => heir.donationsAnterieuresParPersonne ?? []).flat(),
  ]
  const dateTransmission = parsedDateReference
  const cutoff = new Date(dateTransmission)
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 15)
  const invalidHistory = allHistories.some(gift => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(gift.date)) return true
    const date = new Date(`${gift.date}T00:00:00.000Z`)
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== gift.date
      || date >= dateTransmission || !Number.isFinite(gift.montant) || gift.montant <= 0
      || (gift.regime === 'ordinaire' && (!Number.isFinite(gift.droitsPayes) || (gift.droitsPayes ?? -1) < 0))
      || !['ordinaire', '790G', '790Abis'].includes(gift.regime)
  })
  if (invalidHistory) {
    return { montant, heirs: [], totalDroits: 0, netTransmis: montant, tauxEffectifGlobal: 0, unsupportedReason: 'Vérifiez les dates, montants, droits payés et régimes des donations antérieures. Les dons doivent précéder la date de simulation.' }
  }
  const activeHistory = (history: PriorDonation[]) => history.filter(gift => {
    if (gift.regime !== 'ordinaire') return false
    const date = new Date(`${gift.date}T00:00:00.000Z`)
    return date > cutoff
  })

  // Without descendants, the spouse's statutory share depends on surviving
  // ascendants. This input does not capture that family structure, so do not
  // invent a 50/50 split or assume the spouse inherits the whole estate.
  if (hasConjoint && nbEnfants === 0) {
    return {
      montant,
      heirs: [],
      totalDroits: 0,
      netTransmis: montant,
      tauxEffectifGlobal: 0,
      unsupportedReason: 'Sans descendant, la part du conjoint dépend notamment des ascendants survivants, que cette simulation ne recueille pas.',
    }
  }

  if (!hasConjoint && nbEnfants === 0 && otherHeirs.some((heir) => heir.count > 0 && heir.type === 'frere_soeur' && heir.frereSoeurExoneration !== 'oui' && heir.frereSoeurExoneration !== 'non')) {
    return {
      montant,
      heirs: [],
      totalDroits: 0,
      netTransmis: montant,
      tauxEffectifGlobal: 0,
      unsupportedReason: 'L’exonération d’un frère ou d’une sœur dépend de trois conditions personnelles que cette simulation doit confirmer avant de chiffrer ses droits.',
    }
  }

  const totalOthers = otherHeirs.reduce((s, h) => s + (h.count || 0), 0)
  const heirs: HeirTaxResult[] = []

  // Simplified share scenarios. The no-descendant and non-child-beneficiary
  // cases do not model all statutory shares, wills, or property-origin rules.
  let conjointShare = 0
  let childrenTotalShare = 0
  let othersPool = 0

  if (hasConjoint && nbEnfants > 0) {
    if (conjointOption === 'pleine_propriete' || !allChildrenCommon) {
      conjointShare = montant * 0.25
      childrenTotalShare = montant * 0.75
    } else {
      const usufruitRate = getUsufruitRate(conjointAge)
      conjointShare = montant * usufruitRate
      childrenTotalShare = montant * (1 - usufruitRate)
    }
  } else if (hasConjoint && nbEnfants === 0 && totalOthers > 0) {
    conjointShare = montant * 0.5
    othersPool = montant * 0.5
  } else if (hasConjoint) {
    conjointShare = montant
  } else if (nbEnfants > 0) {
    childrenTotalShare = montant
  } else {
    othersPool = montant
  }

  // Conjoint
  if (hasConjoint) {
    const tax = computeHeirTax(conjointShare, 'conjoint', ABATTEMENTS_SUCCESSION)
    heirs.push({
      ...tax,
      type: 'conjoint',
      label: 'Conjoint survivant (mariage)',
      count: 1,
      droitsTotal: 0,
    })
  }

  // Enfants
  if (nbEnfants > 0 && childrenTotalShare > 0) {
    const partParEnfant = childrenTotalShare / nbEnfants
    const nbHandicapes = enfantsHandicapes ? enfantsHandicapes.filter(Boolean).length : Math.max(0, Math.min(nbEnfants, nbEnfantsHandicapes))
    if (donationsAnterieuresEnfants) {
      for (let index = 0; index < nbEnfants; index += 1) {
        const handicape = enfantsHandicapes ? enfantsHandicapes[index] : index < nbHandicapes
        const tax = computeHeirTax(partParEnfant, 'enfant', ABATTEMENTS_SUCCESSION, false, handicape, activeHistory(donationsAnterieuresEnfants[index]))
        heirs.push({
          ...tax,
          type: 'enfant',
          label: `Enfant ${index + 1}${handicape ? ' (abattement handicap)' : ''}`,
          count: 1,
          droitsTotal: tax.droits,
        })
      }
    } else {
    const nbSansAbattementHandicap = nbEnfants - nbHandicapes
    if (nbSansAbattementHandicap > 0) {
      const tax = computeHeirTax(partParEnfant, 'enfant', ABATTEMENTS_SUCCESSION)
      heirs.push({
        ...tax,
        type: 'enfant',
        label: nbSansAbattementHandicap === 1 ? 'Enfant' : `Enfants (×${nbSansAbattementHandicap})`,
        count: nbSansAbattementHandicap,
        droitsTotal: tax.droits * nbSansAbattementHandicap,
      })
    }
    if (nbHandicapes > 0) {
      const tax = computeHeirTax(partParEnfant, 'enfant', ABATTEMENTS_SUCCESSION, false, true)
      heirs.push({
        ...tax,
        type: 'enfant',
        label: nbHandicapes === 1 ? 'Enfant (abattement handicap)' : `Enfants (abattement handicap ×${nbHandicapes})`,
        count: nbHandicapes,
        droitsTotal: tax.droits * nbHandicapes,
      })
    }
    }
  }

  // Autres héritiers
  if (totalOthers > 0 && othersPool > 0) {
    const partParAutre = othersPool / totalOthers
    for (const heir of otherHeirs) {
      if (!heir.count || heir.count <= 0) continue
      const exonerationFrereSoeur = heir.type === 'frere_soeur' && heir.frereSoeurExoneration === 'oui'
      const nbHandicapes = exonerationFrereSoeur ? 0 : Math.max(0, Math.min(heir.count, heir.nbHandicapes ?? 0))
      if (heir.donationsAnterieuresParPersonne) {
        for (let index = 0; index < heir.count; index += 1) {
          const handicape = index < nbHandicapes
          const tax = computeHeirTax(partParAutre, heir.type, ABATTEMENTS_SUCCESSION, exonerationFrereSoeur, handicape, activeHistory(heir.donationsAnterieuresParPersonne[index]))
          heirs.push({
            ...tax,
            type: heir.type,
            label: `${HEIR_LABELS[heir.type]} ${index + 1}${handicape ? ' (abattement handicap)' : ''}`,
            count: 1,
            droitsTotal: tax.droits,
          })
        }
        continue
      }
      const nbSansAbattementHandicap = heir.count - nbHandicapes
      if (nbSansAbattementHandicap > 0) {
        const tax = computeHeirTax(partParAutre, heir.type, ABATTEMENTS_SUCCESSION, exonerationFrereSoeur)
        heirs.push({
          ...tax,
          type: heir.type,
          label: nbSansAbattementHandicap === 1
            ? HEIR_LABELS[heir.type]
            : `${HEIR_LABELS[heir.type]} (×${nbSansAbattementHandicap})`,
          count: nbSansAbattementHandicap,
          droitsTotal: tax.droits * nbSansAbattementHandicap,
        })
      }
      if (nbHandicapes > 0) {
        const tax = computeHeirTax(partParAutre, heir.type, ABATTEMENTS_SUCCESSION, false, true)
        heirs.push({
          ...tax,
          type: heir.type,
          label: nbHandicapes === 1
            ? `${HEIR_LABELS[heir.type]} (abattement handicap)`
            : `${HEIR_LABELS[heir.type]} (abattement handicap ×${nbHandicapes})`,
          count: nbHandicapes,
          droitsTotal: tax.droits * nbHandicapes,
        })
      }
    }
  } else if (totalOthers > 0 && nbEnfants > 0) {
    // This simplified scenario allocates no share to other beneficiaries when
    // children are present; testamentary gifts are not represented here.
    for (const heir of otherHeirs) {
      if (!heir.count || heir.count <= 0) continue
      heirs.push({
        type: heir.type,
        label: heir.count === 1
          ? HEIR_LABELS[heir.type]
          : `${HEIR_LABELS[heir.type]} (×${heir.count})`,
        partBrute: 0,
        abattement: 0,
        assietteTaxable: 0,
        droits: 0,
        tauxEffectif: 0,
        count: heir.count,
        droitsTotal: 0,
        exonereFrereSoeur: false,
      })
    }
  }

  const totalDroits = heirs.reduce((s, h) => s + h.droitsTotal, 0)

  return {
    montant,
    heirs,
    totalDroits,
    netTransmis: montant - totalDroits,
    tauxEffectifGlobal: montant > 0 ? (totalDroits / montant) * 100 : 0,
  }
}

// ──────────────────────────────────────────────────────────────
// DONATION CALCULATION
// ──────────────────────────────────────────────────────────────

export interface DonationInput {
  montant: number
  type: HeirType
  count: number
  donataireHandicape?: boolean
  abattementHandicapDejaUtilise?: number
  abattementOrdinaireDejaUtilise?: number
  donFamilialEligible?: boolean
  donFamilialDejaUtilise?: number
  donFamilialSansDescendance?: boolean
  donFamilialA790BisEligible?: boolean
  donFamilialA790BisMontantAffecte?: number
  donFamilialA790BisDejaUtiliseAvecDonateur?: number
  donFamilialA790BisDejaUtilisePourDonataire?: number
  dateDon?: string
  donationsAnterieures?: PriorDonation[]
}

export interface PriorDonation {
  regime: 'ordinaire' | '790G' | '790Abis' | 'inconnu'
  date: string
  montant: number
  droitsPayes: number | null
}

export function computeDonation(input: DonationInput): DonationResult {
  const {
    montant,
    type,
    count,
    donataireHandicape = false,
    abattementHandicapDejaUtilise = 0,
    abattementOrdinaireDejaUtilise = 0,
    donFamilialEligible = false,
    donFamilialDejaUtilise = 0,
    donFamilialSansDescendance = false,
    donFamilialA790BisEligible = false,
    donFamilialA790BisMontantAffecte = 0,
    donFamilialA790BisDejaUtiliseAvecDonateur = 0,
    donFamilialA790BisDejaUtilisePourDonataire = 0,
    dateDon = '',
    donationsAnterieures = [],
  } = input

  if (montant <= 0 || count <= 0) {
    return {
      montant,
      type,
      count,
      abattement: 0,
      abattementHandicap: 0,
      donFamilialExonere: 0,
      donFamilialA790BisExonere: 0,
      assietteTaxable: 0,
      droits: 0,
      tauxEffectif: 0,
      droitsTotal: 0,
    }
  }

  const invalidHistory = donationsAnterieures.some((donation) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(donation.date)) return true
    const parsedDate = new Date(`${donation.date}T00:00:00.000Z`)
    return Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== donation.date
      || donation.date >= dateDon || !Number.isFinite(donation.montant) || donation.montant <= 0
      || (donation.regime === 'ordinaire' && (!Number.isFinite(donation.droitsPayes) || (donation.droitsPayes ?? -1) < 0))
      || !['ordinaire', '790G', '790Abis'].includes(donation.regime)
  })
  if (invalidHistory) {
    return {
      montant, type, count, abattement: 0, abattementHandicap: 0,
      donFamilialExonere: 0, donFamilialA790BisExonere: 0,
      assietteTaxable: 0, droits: 0, tauxEffectif: 0, droitsTotal: 0,
      unsupportedReason: 'Vérifiez les dates, montants, droits payés et le régime des donations antérieures. Chaque don doit précéder la donation simulée et son régime doit être identifié.',
    }
  }

  const partParDonataire = montant / count
  const dateCourante = /^\d{4}-\d{2}-\d{2}$/.test(dateDon) ? new Date(`${dateDon}T00:00:00.000Z`) : new Date()
  const dateLimiteRappel = new Date(dateCourante)
  dateLimiteRappel.setUTCFullYear(dateLimiteRappel.getUTCFullYear() - 15)
  const donationsRappelees = donationsAnterieures.filter((donation) => donation.regime === 'ordinaire' && new Date(`${donation.date}T00:00:00.000Z`) > dateLimiteRappel)
  const montantAnterieurRappele = donationsRappelees.reduce((total, donation) => total + donation.montant, 0)
  const droitsAnterieursPayes = donationsRappelees.reduce((total, donation) => total + (donation.droitsPayes ?? 0), 0)
  const abattementDisponible = Math.max(
    0,
    (ABATTEMENTS_DONATION[type] ?? ABATTEMENTS_DONATION.autre)
      - Math.max(0, abattementOrdinaireDejaUtilise, Math.min(ABATTEMENTS_DONATION[type] ?? ABATTEMENTS_DONATION.autre, montantAnterieurRappele)),
  )
  const typeEligibleDonFamilial = type === 'enfant'
    || type === 'petit_enfant'
    || type === 'arriere_petit_enfant'
    || (type === 'neveu_niece' && donFamilialSansDescendance)
  const plafondDonFamilialRestant = Math.max(0, 31_865 - Math.min(31_865, Math.max(0, donFamilialDejaUtilise)))
  const parsedDateDon = /^\d{4}-\d{2}-\d{2}$/.test(dateDon)
    ? new Date(`${dateDon}T00:00:00.000Z`)
    : null
  const validDateDon = parsedDateDon !== null
    && !Number.isNaN(parsedDateDon.getTime())
    && parsedDateDon.toISOString().slice(0, 10) === dateDon
  const date790ABisEligible = validDateDon
    && dateDon >= '2025-02-15'
    && dateDon <= '2026-12-31'
  const plafond790ABisParDonateur = Math.max(0, 100_000 - Math.min(100_000, Math.max(0, donFamilialA790BisDejaUtiliseAvecDonateur)))
  const plafond790ABisParDonataire = Math.max(0, 300_000 - Math.min(300_000, Math.max(0, donFamilialA790BisDejaUtilisePourDonataire)))
  const donFamilialA790BisExonere = donFamilialA790BisEligible && typeEligibleDonFamilial && date790ABisEligible
    ? Math.min(
        partParDonataire,
        Math.max(0, donFamilialA790BisMontantAffecte),
        plafond790ABisParDonateur,
        plafond790ABisParDonataire,
      )
    : 0
  // Apply the purpose-bound 790 A bis exemption to the eligible amount first,
  // then apply the ordinary personal allowance and 790 G to the remaining
  // amount. This prevents displayed exemptions from exceeding the gift.
  const abattement = Math.min(Math.max(0, partParDonataire - donFamilialA790BisExonere), abattementDisponible)
  const abattementHandicap = donataireHandicape
    ? Math.min(
        Math.max(0, 159_325 - Math.max(0, abattementHandicapDejaUtilise) - Math.max(0, montantAnterieurRappele - (ABATTEMENTS_DONATION[type] ?? ABATTEMENTS_DONATION.autre))),
        Math.max(0, partParDonataire - donFamilialA790BisExonere - abattement),
      )
    : 0
  const donFamilialExonere = donFamilialEligible && typeEligibleDonFamilial
    ? Math.min(Math.max(0, partParDonataire - donFamilialA790BisExonere - abattement - abattementHandicap), plafondDonFamilialRestant)
    : 0
  const taxableCurrentGift = Math.max(0, partParDonataire - abattement - abattementHandicap - donFamilialExonere - donFamilialA790BisExonere)
  const assietteCumulee = Math.max(0, montantAnterieurRappele + partParDonataire - donFamilialA790BisExonere - donFamilialExonere - (ABATTEMENTS_DONATION[type] ?? ABATTEMENTS_DONATION.autre) - (donataireHandicape ? Math.max(0, 159_325 - abattementHandicapDejaUtilise) : 0))
  const assietteAnterieure = Math.max(0, montantAnterieurRappele - (ABATTEMENTS_DONATION[type] ?? ABATTEMENTS_DONATION.autre) - (donataireHandicape ? Math.max(0, 159_325 - abattementHandicapDejaUtilise) : 0))
  const assietteTaxable = donationsRappelees.length > 0 ? Math.max(0, assietteCumulee - assietteAnterieure) : taxableCurrentGift

  let droitsCumules: number
  if (type === 'conjoint') {
    droitsCumules = applyBareme(assietteCumulee, BAREME_CONJOINT_DONATION)
  } else if (type === 'enfant' || type === 'petit_enfant' || type === 'arriere_petit_enfant') {
    droitsCumules = applyBareme(assietteCumulee, BAREME_LIGNE_DIRECTE)
  } else if (type === 'frere_soeur') {
    droitsCumules = applyBareme(assietteCumulee, BAREME_FRERE_SOEUR)
  } else if (type === 'neveu_niece') {
    droitsCumules = Math.round(assietteCumulee * 0.55)
  } else {
    droitsCumules = Math.round(assietteCumulee * 0.60)
  }
  const droits = Math.max(0, droitsCumules - droitsAnterieursPayes)

  return {
    montant,
    type,
    count,
    abattement,
    abattementHandicap,
    donFamilialExonere,
    donFamilialA790BisExonere,
    assietteTaxable,
    droits,
    tauxEffectif: montant > 0 ? (droits * count / montant) * 100 : 0,
    droitsTotal: droits * count,
  }
}

// ──────────────────────────────────────────────────────────────
// PACTE DUTREIL (transmission d'entreprise)
// ──────────────────────────────────────────────────────────────

export interface PacteDutreilInput {
  valeurTitres: number
  quotaPart: number // % détenu
  engagementConservation: boolean // engagement collectif + individuel
  activiteOperationale: boolean // société opérationnelle
}

export interface PacteDutreilResult {
  exonere: number
  taxable: number
  economie: number
  conditions: string[]
}

export function computePacteDutreil(input: PacteDutreilInput): PacteDutreilResult {
  const { valeurTitres, quotaPart, engagementConservation, activiteOperationale } = input
  const conditions: string[] = []

  if (!activiteOperationale) {
    conditions.push('❌ Société non opérationnelle (holding pure) — Pacte Dutreil non applicable')
    return { exonere: 0, taxable: valeurTitres, economie: 0, conditions }
  }

  if (quotaPart < 20) {
    conditions.push('❌ Quota < 20% — Pacte Dutreil non applicable (art. 787 B CGI)')
    return { exonere: 0, taxable: valeurTitres, economie: 0, conditions }
  }

  if (!engagementConservation) {
    conditions.push('⚠️ Engagement de conservation non souscrit — Exonération 75% non acquise')
    return { exonere: 0, taxable: valeurTitres, economie: 0, conditions }
  }

  // Exonération 75% (art. 787 B CGI)
  const exonere = Math.round(valeurTitres * 0.75)
  const taxable = valeurTitres - exonere
  const economie = exonere // économie potentielle sur la base taxable

  conditions.push('✅ Société opérationnelle')
  conditions.push(`✅ Quota détenu : ${quotaPart}% (≥ 20%)`)
  conditions.push('✅ Engagement collectif + individuel souscrits')
  conditions.push('📋 Exonération partielle de 75% de la valeur des titres (art. 787 B CGI)')
  conditions.push('⚠️ Maintien des engagements pendant 6 ans requis')

  return { exonere, taxable, economie, conditions }
}

// ──────────────────────────────────────────────────────────────
// ASSURANCE VIE
// ──────────────────────────────────────────────────────────────

export interface AssuranceVieInput {
  primesAvant70Ans: number
  primesApres70Ans: number
  nbBeneficiaires: number
  ageSouscripteur: number
  beneficiaireType?: HeirType // default: 'enfant' for barème après 70 ans
}

export interface AssuranceVieResult {
  abattementTotal: number
  taxable: number
  droits: number
  details: string[]
}

/** Prélèvement forfaitaire sur primes avant 70 ans (art. 990 I CGI).
 *  20% jusqu'à 852 500 € taxable, puis 31.25% au-delà. */
const PF_ASSURANCE_VIE_AVANT_70_SEUIL = 852_500
const PF_ASSURANCE_VIE_AVANT_70_TAUX1 = 0.20
const PF_ASSURANCE_VIE_AVANT_70_TAUX2 = 0.3125

export function computeAssuranceVie(input: AssuranceVieInput): AssuranceVieResult {
  const { primesAvant70Ans, primesApres70Ans, nbBeneficiaires, ageSouscripteur } = input
  const details: string[] = []

  // ── Primes versées avant 70 ans (art. 990 I CGI) ──
  // Abattement de 152 500 € par bénéficiaire, puis PF de 20% / 31.25%.
  const abattementAvant70 = Math.min(primesAvant70Ans, 152_500 * nbBeneficiaires)
  const taxableAvant70 = Math.max(0, primesAvant70Ans - abattementAvant70)

  let droitsAvant70 = 0
  if (taxableAvant70 > 0) {
    const partAuTaux1 = Math.min(taxableAvant70, PF_ASSURANCE_VIE_AVANT_70_SEUIL)
    const partAuTaux2 = Math.max(0, taxableAvant70 - PF_ASSURANCE_VIE_AVANT_70_SEUIL)
    droitsAvant70 = partAuTaux1 * PF_ASSURANCE_VIE_AVANT_70_TAUX1 + partAuTaux2 * PF_ASSURANCE_VIE_AVANT_70_TAUX2
  }

  details.push(`Primes < 70 ans : ${primesAvant70Ans.toLocaleString('fr-FR')} €`)
  details.push(`Abattement (${nbBeneficiaires} bénéficiaires × 152 500 €) : ${abattementAvant70.toLocaleString('fr-FR')} €`)
  details.push(`Taxable avant 70 ans : ${taxableAvant70.toLocaleString('fr-FR')} €`)
  details.push(`Droits avant 70 ans : ${Math.round(droitsAvant70).toLocaleString('fr-FR')} €`)

  // ── Primes versées après 70 ans (art. 757 B CGI) ──
  // Abattement global de 30 500 €, puis droits de succession selon le barème.
  const abattementApres70 = Math.min(primesApres70Ans, 30_500)
  const taxableApres70 = Math.max(0, primesApres70Ans - abattementApres70)

  // Appliquer le barème de succession de la ligne directe sur le taxable après 70 ans
  let droitsApres70 = 0
  if (taxableApres70 > 0) {
    // Barème ligne directe (abattement enfant déjà consommé, on applique directement le barème)
    droitsApres70 = applyBareme(taxableApres70, BAREME_LIGNE_DIRECTE)
  }

  details.push(`Primes ≥ 70 ans : ${primesApres70Ans.toLocaleString('fr-FR')} €`)
  details.push(`Abattement global : ${abattementApres70.toLocaleString('fr-FR')} €`)
  details.push(`Taxable après 70 ans : ${taxableApres70.toLocaleString('fr-FR')} €`)
  details.push(`Droits après 70 ans (barème ligne directe) : ${Math.round(droitsApres70).toLocaleString('fr-FR')} €`)

  const abattementTotal = abattementAvant70 + abattementApres70
  const taxable = taxableAvant70 + taxableApres70
  const droits = Math.round(droitsAvant70 + droitsApres70)

  if (ageSouscripteur < 70) {
    details.push('ℹ️ Les primes versées après 70 ans bénéficieront de l\'abattement de 30 500 €')
  }

  return { abattementTotal, taxable, droits, details }
}

// ──────────────────────────────────────────────────────────────
// DÉMembrement — usufruit / nue-propriété (art. 669 CGI)
// ──────────────────────────────────────────────────────────────

export interface DemembrementInput {
  valeurTotale: number // valeur de la pleine propriété
  ageUsufruitier: number // âge de l'usufruitier (souvent le donateur qui se réserve l'usufruit)
}

export interface DemembrementResult {
  valeurTotale: number
  usufruit: { taux: number; valeur: number }
  nuePropriete: { taux: number; valeur: number }
  details: string[]
}

/** Calcule le split usufruit / nue-propriété selon l'âge de l'usufruitier (art. 669 CGI).
 *  Le barème légal donne l'usufruit selon l'âge, le reste revient à la nue-propriété.
 */
export function computeDemembrement(input: DemembrementInput): DemembrementResult {
  const { valeurTotale, ageUsufruitier } = input
  const details: string[] = []

  const tauxUsufruit = getUsufruitRate(ageUsufruitier)
  const tauxNuePropriete = getNueProprieteRate(ageUsufruitier)
  const valeurUsufruit = Math.round(valeurTotale * tauxUsufruit)
  const valeurNuePropriete = Math.round(valeurTotale * tauxNuePropriete)

  details.push(`Valeur totale : ${valeurTotale.toLocaleString('fr-FR')} €`)
  details.push(`Âge usufruitier : ${ageUsufruitier} ans`)
  details.push(`Taux usufruit : ${(tauxUsufruit * 100).toFixed(0)} %`)
  details.push(`Taux nue-propriété : ${(tauxNuePropriete * 100).toFixed(0)} %`)
  details.push(`Valeur usufruit : ${valeurUsufruit.toLocaleString('fr-FR')} €`)
  details.push(`Valeur nue-propriété : ${valeurNuePropriete.toLocaleString('fr-FR')} €`)

  return {
    valeurTotale,
    usufruit: { taux: tauxUsufruit, valeur: valeurUsufruit },
    nuePropriete: { taux: tauxNuePropriete, valeur: valeurNuePropriete },
    details,
  }
}
// ──────────────────────────────────────────────────────────────

export interface DonationPartageInput {
  montantTotal: number
  enfants: { nom: string; part: number }[] // part en %
  valeursGelees: boolean
}

export interface DonationPartageResult {
  parEnfant: { nom: string; part: number; abattement: number; taxable: number; droits: number }[]
  totalDroits: number
  avantage: string[]
}

export function computeDonationPartage(input: DonationPartageInput): DonationPartageResult {
  const { montantTotal, enfants, valeursGelees } = input
  const parEnfant = enfants.map(e => {
    const part = Math.round(montantTotal * e.part / 100)
    const abattement = Math.min(part, 100_000)
    const taxable = Math.max(0, part - abattement)
    const droits = applyBareme(taxable, BAREME_LIGNE_DIRECTE)
    return { nom: e.nom, part, abattement, taxable, droits }
  })

  const totalDroits = parEnfant.reduce((s, e) => s + e.droits, 0)
  const avantage: string[] = [
    '✅ Valeurs gelées au jour de la donation-partage',
    '✅ Pas de rappel fiscal à la succession',
    '✅ Évite l\'indivision successorale',
  ]
  if (!valeursGelees) {
    avantage.push('⚠️ Attention : sans gel des valeurs, rappel fiscal possible')
  }

  return { parEnfant, totalDroits, avantage }
}

// ──────────────────────────────────────────────────────────────
// FORMATTING
// ──────────────────────────────────────────────────────────────

export function fmtEUR(n: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n)
}

export function fmtPct(n: number): string {
  return n.toFixed(1).replace('.', ',') + '\u202F%'
}

export function fmtNum(n: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n)
}

export function parseMontant(raw: string): number {
  return parseFloat(raw.replace(/[\s€,.\u00a0\u202f]/g, '')) || 0
}
