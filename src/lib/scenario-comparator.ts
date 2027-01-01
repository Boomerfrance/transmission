/**
 * Comparateur « Et si… ? » — side-by-side consequences using the shared tax
 * engine. Every scenario is an estimate on declared, simplified assumptions;
 * this module never recommends an "optimal" choice.
 */

import {
  ABATTEMENTS_DONATION,
  computeAssuranceVie,
  computeDemembrement,
  computeDonation,
  computeSuccession,
  fmtEUR,
} from './tax-engine'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export type ComparatorMode =
  | 'donation_succession'
  | 'pleine_propriete_demembrement'
  | 'assurance_vie_70'

export interface ComparedScenario {
  id: string
  title: string
  subtitle: string
  droits: number
  valeurTransmise: number
  netTransmis: number
  netParBeneficiaire: number
  tauxEffectif: number
  details: string[]
}

export interface ScenarioComparison {
  mode: ComparatorMode
  title: string
  question: string
  referenceDate: string
  scenarios: ComparedScenario[]
  /** Droits du second scénario moins ceux du premier. */
  differenceDroits: number
  /** Net transmis du second scénario moins celui du premier. */
  differenceNet: number
  lecture: string[]
  hypotheses: string[]
  unsupportedReason?: string
}

export interface DonationSuccessionInput {
  montant: number
  nbEnfants: number
  date?: string
}

export interface DemembrementComparisonInput {
  valeurTotale: number
  ageDonateur: number
  nbEnfants: number
  date?: string
}

export interface AssuranceVieComparisonInput {
  capital: number
  nbBeneficiaires: number
}

function resolveReferenceDate(date?: string): string {
  if (date && ISO_DATE_PATTERN.test(date)) {
    const parsed = new Date(`${date}T00:00:00.000Z`)
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) {
      return date
    }
  }
  return new Date().toISOString().slice(0, 10)
}

function isValidAmount(value: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isValidCount(value: number, max = 20): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max
}

function effectiveRate(droits: number, valeurTransmise: number): number {
  return valeurTransmise > 0 ? (droits / valeurTransmise) * 100 : 0
}

function unsupportedComparison(
  mode: ComparatorMode,
  title: string,
  question: string,
  referenceDate: string,
  unsupportedReason: string,
): ScenarioComparison {
  return {
    mode,
    title,
    question,
    referenceDate,
    scenarios: [],
    differenceDroits: 0,
    differenceNet: 0,
    lecture: [],
    hypotheses: [],
    unsupportedReason,
  }
}

function differenceSentence(
  differenceDroits: number,
  firstName: string,
  secondName: string,
): string {
  if (differenceDroits === 0) {
    return `Dans cette hypothèse simplifiée, les droits estimés sont identiques entre « ${firstName} » et « ${secondName} ».`
  }
  if (differenceDroits > 0) {
    return `« ${secondName} » entraîne ${fmtEUR(differenceDroits)} de droits de plus que « ${firstName} » dans cette hypothèse.`
  }
  return `« ${secondName} » entraîne ${fmtEUR(-differenceDroits)} de droits de moins que « ${firstName} » dans cette hypothèse.`
}

export function compareDonationVsSuccession(
  input: DonationSuccessionInput,
): ScenarioComparison {
  const referenceDate = resolveReferenceDate(input.date)
  const mode: ComparatorMode = 'donation_succession'
  const title = 'Donation maintenant ou succession plus tard'
  const question = 'Que change le moment de la transmission pour un même montant ?'

  if (!isValidAmount(input.montant)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Saisissez un montant à transmettre supérieur à 0 €.')
  }
  if (!isValidCount(input.nbEnfants)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Indiquez entre 1 et 20 enfants bénéficiaires.')
  }

  const donation = computeDonation({
    montant: input.montant,
    type: 'enfant',
    count: input.nbEnfants,
    dateDon: referenceDate,
  })
  const succession = computeSuccession({
    montant: input.montant,
    dateReference: referenceDate,
    hasConjoint: false,
    nbEnfants: input.nbEnfants,
    allChildrenCommon: false,
    conjointOption: 'pleine_propriete',
    conjointAge: 70,
    otherHeirs: [],
  })

  if (donation.unsupportedReason || succession.unsupportedReason) {
    return unsupportedComparison(
      mode,
      title,
      question,
      referenceDate,
      donation.unsupportedReason ?? succession.unsupportedReason ?? 'Simulation indisponible avec ces données.',
    )
  }

  const donationNet = input.montant - donation.droitsTotal
  const donationScenario: ComparedScenario = {
    id: 'donation_now',
    title: 'Donation maintenant',
    subtitle: 'Droits exigibles au moment de la donation',
    droits: donation.droitsTotal,
    valeurTransmise: input.montant,
    netTransmis: donationNet,
    netParBeneficiaire: donationNet / input.nbEnfants,
    tauxEffectif: effectiveRate(donation.droitsTotal, input.montant),
    details: [
      `Abattement appliqué par enfant : ${fmtEUR(donation.abattement)}`,
      `Part taxable par enfant : ${fmtEUR(donation.assietteTaxable)}`,
      `Droits exigibles dès la donation pour ${input.nbEnfants} enfant${input.nbEnfants > 1 ? 's' : ''}`,
    ],
  }

  const childHeir = succession.heirs.find((heir) => heir.type === 'enfant')
  const abattementParEnfant = childHeir?.abattement
    ?? Math.min(input.montant / input.nbEnfants, ABATTEMENTS_DONATION.enfant)
  const successionScenario: ComparedScenario = {
    id: 'succession_later',
    title: 'Succession plus tard',
    subtitle: 'Droits liquidés lors de la succession',
    droits: succession.totalDroits,
    valeurTransmise: succession.montant,
    netTransmis: succession.netTransmis,
    netParBeneficiaire: succession.netTransmis / input.nbEnfants,
    tauxEffectif: succession.tauxEffectifGlobal,
    details: [
      `Part brute par enfant : ${fmtEUR(input.montant / input.nbEnfants)}`,
      `Abattement appliqué par enfant : ${fmtEUR(abattementParEnfant)}`,
      'Sans conjoint survivant ni autre héritier (hypothèse simplifiée)',
    ],
  }

  const differenceDroits = successionScenario.droits - donationScenario.droits
  const differenceNet = successionScenario.netTransmis - donationScenario.netTransmis

  return {
    mode,
    title,
    question,
    referenceDate,
    scenarios: [donationScenario, successionScenario],
    differenceDroits,
    differenceNet,
    lecture: [
      differenceSentence(differenceDroits, donationScenario.title, successionScenario.title),
      'Dans ce cas simplifié, la donation et la succession appliquent le même abattement par enfant et le même barème en ligne directe : l’écart, s’il existe, vient surtout du calendrier et des situations personnelles.',
      'Une donation rend les droits exigibles maintenant et consomme l’abattement ; après 15 ans, cet abattement peut être reconstitué pour de nouveaux dons. La frise de transmission permet de suivre cette fenêtre.',
      'Les frais, le changement de propriétaire et la protection du conjoint survivant ne sont pas chiffrés ici : ils doivent être vérifiés avec un notaire.',
    ],
    hypotheses: [
      'Montant transmis en pleine propriété, sans autre bien ni dette.',
      'Enfants bénéficiaires à parts égales, sans conjoint survivant ni autre héritier.',
      'Aucun don antérieur rappelé dans les 15 ans ni dispositif particulier (790 G, 790 A bis, handicap).',
      'Barème et abattements du moteur fiscal à la date de référence ; estimation indicative, pas un conseil fiscal.',
    ],
  }
}

export function comparePleineProprieteVsDemembrement(
  input: DemembrementComparisonInput,
): ScenarioComparison {
  const referenceDate = resolveReferenceDate(input.date)
  const mode: ComparatorMode = 'pleine_propriete_demembrement'
  const title = 'Pleine propriété ou démembrement'
  const question = 'Que change le fait de conserver l’usufruit du bien donné ?'

  if (!isValidAmount(input.valeurTotale)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Saisissez une valeur de bien supérieure à 0 €.')
  }
  if (!Number.isFinite(input.ageDonateur) || !Number.isInteger(input.ageDonateur) || input.ageDonateur < 18 || input.ageDonateur > 100) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Indiquez un âge de donateur entre 18 et 100 ans.')
  }
  if (!isValidCount(input.nbEnfants)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Indiquez entre 1 et 20 enfants bénéficiaires.')
  }

  const demembrement = computeDemembrement({
    valeurTotale: input.valeurTotale,
    ageUsufruitier: input.ageDonateur,
  })
  const pleinePropriete = computeDonation({
    montant: input.valeurTotale,
    type: 'enfant',
    count: input.nbEnfants,
    dateDon: referenceDate,
  })
  const nuePropriete = computeDonation({
    montant: demembrement.nuePropriete.valeur,
    type: 'enfant',
    count: input.nbEnfants,
    dateDon: referenceDate,
  })

  if (pleinePropriete.unsupportedReason || nuePropriete.unsupportedReason) {
    return unsupportedComparison(
      mode,
      title,
      question,
      referenceDate,
      pleinePropriete.unsupportedReason ?? nuePropriete.unsupportedReason ?? 'Simulation indisponible avec ces données.',
    )
  }

  const pleineNet = input.valeurTotale - pleinePropriete.droitsTotal
  const nueNet = demembrement.nuePropriete.valeur - nuePropriete.droitsTotal
  const fullScenario: ComparedScenario = {
    id: 'pleine_propriete',
    title: 'Pleine propriété',
    subtitle: 'Le bien est transmis en totalité dès maintenant',
    droits: pleinePropriete.droitsTotal,
    valeurTransmise: input.valeurTotale,
    netTransmis: pleineNet,
    netParBeneficiaire: pleineNet / input.nbEnfants,
    tauxEffectif: effectiveRate(pleinePropriete.droitsTotal, input.valeurTotale),
    details: [
      `Valeur transmise immédiatement : ${fmtEUR(input.valeurTotale)}`,
      `Abattement appliqué par enfant : ${fmtEUR(pleinePropriete.abattement)}`,
      'Aucun usufruit conservé par le donateur',
    ],
  }

  const usufruitPercent = Math.round(demembrement.usufruit.taux * 100)
  const nuePercent = Math.round(demembrement.nuePropriete.taux * 100)
  const nueScenario: ComparedScenario = {
    id: 'nue_propriete',
    title: 'Démembrement (nue-propriété seule)',
    subtitle: 'Le donateur conserve l’usufruit du bien',
    droits: nuePropriete.droitsTotal,
    valeurTransmise: demembrement.nuePropriete.valeur,
    netTransmis: nueNet,
    netParBeneficiaire: nueNet / input.nbEnfants,
    tauxEffectif: effectiveRate(nuePropriete.droitsTotal, demembrement.nuePropriete.valeur),
    details: [
      `Usufruit conservé par le donateur : ${fmtEUR(demembrement.usufruit.valeur)} (${usufruitPercent} %)`,
      `Nue-propriété transmise : ${fmtEUR(demembrement.nuePropriete.valeur)} (${nuePercent} %)`,
      `Abattement appliqué par enfant : ${fmtEUR(nuePropriete.abattement)}`,
      'À l’extinction de l’usufruit, le bénéficiaire réunit la pleine propriété (hors frais et cas particuliers)',
    ],
  }

  const differenceDroits = nueScenario.droits - fullScenario.droits
  const differenceNet = nueScenario.netTransmis - fullScenario.netTransmis
  const droitsSentence = differenceDroits === 0
    ? 'Les droits immédiats sont identiques dans les deux scénarios.'
    : differenceDroits < 0
      ? `La nue-propriété réduit les droits immédiats de ${fmtEUR(-differenceDroits)} par rapport à une donation en pleine propriété.`
      : `La nue-propriété entraîne ${fmtEUR(differenceDroits)} de droits immédiats de plus qu’une donation en pleine propriété dans cette hypothèse.`

  return {
    mode,
    title,
    question,
    referenceDate,
    scenarios: [fullScenario, nueScenario],
    differenceDroits,
    differenceNet,
    lecture: [
      droitsSentence,
      `En contrepartie, le donateur conserve l’usufruit (${fmtEUR(demembrement.usufruit.valeur)}, soit ${usufruitPercent} % de la valeur) : il continue d’utiliser le bien ou d’en percevoir les revenus, tandis que le bénéficiaire ne dispose que de la nue-propriété (${nuePercent} %) jusqu’à l’extinction.`,
      'La valeur transmise immédiatement est plus faible, mais le bénéficiaire réunit ensuite la pleine propriété sans nouveau calcul de droits dans ce cadre simplifié.',
      'Un démembrement suppose un cadre notarié et un arbitrage entre droits immédiats, besoins du donateur et situation du bénéficiaire : ce comparateur ne tranche pas à votre place.',
    ],
    hypotheses: [
      `Valeur du bien retenue pour la donation, sans décote ni frais de notaire (âge retenu : ${input.ageDonateur} ans).`,
      'Barème de l’article 669 CGI appliqué par le moteur fiscal, avec un usufruit viager supposé.',
      'Enfants bénéficiaires à parts égales, aucun don antérieur ni autre dispositif particulier.',
      'La valeur future du bien, les revenus de l’usufruit et les cas particuliers d’extinction ne sont pas modélisés.',
    ],
  }
}

export function compareAssuranceVieBeforeAfter70(
  input: AssuranceVieComparisonInput,
): ScenarioComparison {
  const referenceDate = resolveReferenceDate()
  const mode: ComparatorMode = 'assurance_vie_70'
  const title = 'Assurance-vie : avant ou après 70 ans'
  const question = 'Que change l’âge du souscripteur au moment des versements ?'

  if (!isValidAmount(input.capital)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Saisissez un capital supérieur à 0 €.')
  }
  if (!isValidCount(input.nbBeneficiaires)) {
    return unsupportedComparison(mode, title, question, referenceDate, 'Indiquez entre 1 et 20 bénéficiaires désignés.')
  }

  const avant70 = computeAssuranceVie({
    primesAvant70Ans: input.capital,
    primesApres70Ans: 0,
    nbBeneficiaires: input.nbBeneficiaires,
    ageSouscripteur: 65,
  })
  const apres70 = computeAssuranceVie({
    primesAvant70Ans: 0,
    primesApres70Ans: input.capital,
    nbBeneficiaires: input.nbBeneficiaires,
    ageSouscripteur: 75,
  })

  const avantNet = input.capital - avant70.droits
  const apresNet = input.capital - apres70.droits
  const avantScenario: ComparedScenario = {
    id: 'assurance_vie_avant_70',
    title: 'Primes versées avant 70 ans',
    subtitle: 'Abattement de 152 500 € par bénéficiaire désigné',
    droits: avant70.droits,
    valeurTransmise: input.capital,
    netTransmis: avantNet,
    netParBeneficiaire: avantNet / input.nbBeneficiaires,
    tauxEffectif: effectiveRate(avant70.droits, input.capital),
    details: [
      `Abattement total estimé : ${fmtEUR(avant70.abattementTotal)}`,
      `Assiette taxable : ${fmtEUR(avant70.taxable)}`,
      'Prélèvement forfaitaire de 20 % jusqu’à 852 500 €, puis 31,25 % au-delà (moteur simplifié)',
    ],
  }

  const apresScenario: ComparedScenario = {
    id: 'assurance_vie_apres_70',
    title: 'Primes versées après 70 ans',
    subtitle: 'Abattement global de 30 500 €, puis barème en ligne directe',
    droits: apres70.droits,
    valeurTransmise: input.capital,
    netTransmis: apresNet,
    netParBeneficiaire: apresNet / input.nbBeneficiaires,
    tauxEffectif: effectiveRate(apres70.droits, input.capital),
    details: [
      `Abattement global estimé : ${fmtEUR(apres70.abattementTotal)}`,
      `Assiette taxable : ${fmtEUR(apres70.taxable)}`,
      'Droits calculés selon le barème en ligne directe du moteur fiscal',
    ],
  }

  const differenceDroits = apresScenario.droits - avantScenario.droits
  const differenceNet = apresScenario.netTransmis - avantScenario.netTransmis
  const droitsSentence = differenceDroits === 0
    ? 'Les droits estimés sont identiques dans les deux hypothèses pour ce capital.'
    : differenceDroits > 0
      ? `Des primes versées après 70 ans entraînent ${fmtEUR(differenceDroits)} de droits estimés de plus que les mêmes primes versées avant 70 ans.`
      : `Des primes versées avant 70 ans entraînent ${fmtEUR(-differenceDroits)} de droits estimés de plus dans cette hypothèse.`

  return {
    mode,
    title,
    question,
    referenceDate,
    scenarios: [avantScenario, apresScenario],
    differenceDroits,
    differenceNet,
    lecture: [
      droitsSentence,
      'L’écart vient de l’abattement : 152 500 € par bénéficiaire pour les primes versées avant 70 ans, contre un abattement global de 30 500 € pour celles versées après 70 ans.',
      'Le calendrier des versements et l’âge réel du souscripteur comptent : un versement avant 70 ans n’a pas le même traitement qu’un versement postérieur pour un même capital.',
      'Les capitaux décès et la clause bénéficiaire obéissent à des règles propres, notamment en présence de primes manifestement exagérées : faites relire votre contrat.',
    ],
    hypotheses: [
      `Même capital de ${fmtEUR(input.capital)} versé en une fois, sans rendement ni retrait.`,
      `Bénéficiaires désignés : enfants, parts égales (${input.nbBeneficiaires} bénéficiaire${input.nbBeneficiaires > 1 ? 's' : ''}).`,
      'Barèmes des articles 990 I et 757 B CGI appliqués par le moteur fiscal, sans autre contrat ni prime antérieure.',
      'Ce mode compare des versements entièrement avant 70 ans ou entièrement après 70 ans ; les versements mixtes ne sont pas simulés ici.',
    ],
  }
}
