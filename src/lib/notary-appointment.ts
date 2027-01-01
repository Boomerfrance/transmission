/**
 * Préparation du rendez-vous notaire.
 *
 * Turns the family dossier into a meeting brief: readiness checks, suggested
 * questions, documents to bring, and space to record answers and next steps.
 * Everything is preparation — no legal or tax advice.
 */

import { canvasQuestionTitles } from './canvas-questionnaire'
import { getDifferingCanvasQuestions } from './canvas-responses'
import { dossierHeirType } from './dossier-succession'
import { fmtEUR } from './tax-engine'

export const NOTARY_APPOINTMENT_DISCLAIMER =
  'Document de préparation à relire avec votre notaire. Il ne constitue pas un conseil juridique ou fiscal et ne remplace pas les pièces originales.'

export const APPOINTMENT_GOALS = [
  { id: 'options', label: 'Comprendre les options de transmission' },
  { id: 'donation', label: 'Préparer une donation' },
  { id: 'succession', label: 'Préparer une succession' },
  { id: 'protection', label: 'Organiser la protection du conjoint' },
  { id: 'autre', label: 'Autre objectif' },
] as const

export type AppointmentGoal = (typeof APPOINTMENT_GOALS)[number]['id']

export const QUESTION_CATEGORY_LABELS = {
  famille: 'Famille',
  patrimoine: 'Patrimoine',
  fiscalite: 'Fiscalité',
  documents: 'Documents',
  organisation: 'Organisation',
} as const

export type QuestionCategory = keyof typeof QUESTION_CATEGORY_LABELS

export const READINESS_STATUS_LABELS = {
  ready: 'Prêt',
  attention: 'À vérifier',
  missing: 'À compléter',
} as const

export type ReadinessStatus = keyof typeof READINESS_STATUS_LABELS

export const ASSET_CATEGORY_LABELS: Record<string, string> = {
  immobilier: 'Immobilier',
  financier: 'Financier',
  professionnel: 'Professionnel',
  autre: 'Autre',
  dette: 'Dettes & Passif',
}

export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  identite: 'Identité',
  patrimoine: 'Patrimoine',
  juridique: 'Juridique',
  fiscal: 'Fiscal',
  autre: 'Autre',
}

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  a_fournir: 'À fournir',
  en_cours: 'En cours',
  obtenu: 'Obtenu',
  non_concerne: 'Non concerné',
}

export interface NotaryDossierData {
  family: {
    id?: string
    name: string
    referencePersonName: string
    referencePersonNeedsReview: boolean
  }
  patrimoine: {
    assets: Array<{ id: string; category: string; label: string; value: string | number }>
    total: number
    totalActif: number
    totalPassif: number
  }
  familyMembers: Array<{ id: string; name: string; relationship: string; birthYear: number | null }>
  canvas: Array<{ sectionId: string; questionId: string; answer: string; agreementStatus?: string }>
  canvasResponses: Array<{ sectionId: string; questionId: string; answer: string }>
  checklist: { items: Array<{ isCompleted: boolean }>; completed: number; total: number; progress: number }
  documents: {
    items: Array<{ id: string; name: string; category: string; status: string }>
    obtained: number
    total: number
  }
}

export interface SuggestedNotaryQuestion {
  id: string
  text: string
  category: QuestionCategory
  reason: string
}

export interface NotaryReadinessItem {
  id: 'family' | 'patrimoine' | 'documents' | 'canvas' | 'checklist'
  label: string
  status: ReadinessStatus
  detail: string
  actionLabel: string
  to: string
}

export interface CustomNotaryQuestion {
  id: string
  text: string
}

export interface NotaryAppointmentState {
  version: 1
  date: string
  time: string
  notaryName: string
  place: string
  participants: string
  goal: AppointmentGoal
  customGoal: string
  selectedQuestionIds: string[]
  customQuestions: CustomNotaryQuestion[]
  questionNotes: Record<string, string>
  voicedQuestionIds: string[]
  documentsToBringIds: string[]
  decisions: string
  nextSteps: string
  nextAppointmentDate: string
  updatedAt: string
}

export interface NotaryBriefQuestion {
  id: string
  text: string
  notes: string
  asked: boolean
  custom: boolean
  categoryLabel: string | null
}

export interface NotaryBriefDocument {
  id: string
  name: string
  categoryLabel: string
  statusLabel: string
  ready: boolean
}

export interface NotaryBrief {
  familyName: string
  generatedAt: string
  dateLabel: string | null
  timeLabel: string | null
  notaryName: string
  place: string
  participants: string
  goalLabel: string
  familyReference: string
  familyMembers: Array<{ name: string; relationshipLabel: string }>
  patrimoine: {
    total: number
    totalActif: number
    totalPassif: number
    assets: Array<{ name: string; categoryLabel: string; value: number; isDebt: boolean }>
  }
  readiness: NotaryReadinessItem[]
  questions: NotaryBriefQuestion[]
  documents: NotaryBriefDocument[]
  decisions: string
  nextSteps: string
  nextAppointmentLabel: string | null
  stats: {
    readyCount: number
    readinessCount: number
    questionCount: number
    askedCount: number
    documentCount: number
    pendingDocumentCount: number
  }
  disclaimer: string
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const MAX_CUSTOM_QUESTIONS = 15
export const MAX_CUSTOM_QUESTION_LENGTH = 240

const LONG_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function isValidAppointmentDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

export function isValidAppointmentTime(value: string): boolean {
  return value === '' || TIME_PATTERN.test(value)
}

export function formatLongDate(iso: string): string | null {
  if (!isValidAppointmentDate(iso)) return null
  return LONG_DATE_FORMAT.format(new Date(`${iso}T00:00:00.000Z`))
}

function uniqueLabels(labels: Array<string | null>): string[] {
  return [...new Set(labels.filter((label): label is string => Boolean(label)))]
}

function canvasTopicLabels(questionIds: string[]): string[] {
  return uniqueLabels(questionIds.map((questionId) => canvasQuestionTitles[questionId] ?? null))
}

function relationshipLabel(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return 'Lien non précisé'
  return trimmed.charAt(0).toLocaleUpperCase('fr-FR') + trimmed.slice(1)
}

function toAmount(value: string | number): number {
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function getGoalLabel(state: NotaryAppointmentState): string {
  if (state.goal === 'autre') return state.customGoal.trim() || 'Autre objectif'
  return APPOINTMENT_GOALS.find((goal) => goal.id === state.goal)?.label ?? 'Objectif non précisé'
}

/**
 * Questions suggested from the dossier. Shared with the Dossier Notaire page.
 */
export function getSuggestedNotaryQuestions(preview: NotaryDossierData): SuggestedNotaryQuestion[] {
  const questions: SuggestedNotaryQuestion[] = []
  const canvasDiscussions = preview.canvas.filter(answer => answer.agreementStatus === 'needs_discussion')
  const hasPriorGifts = preview.canvas.some(answer => answer.questionId === 'existing_donations'
    && answer.answer.trim().length > 0 && answer.answer !== 'Non, aucune')
  const hasSpecialSituation = preview.canvas.some(answer => answer.questionId === 'special_situations' && answer.answer.trim().length > 0)
  const prioritizesMainResidence = preview.canvas.some(answer => answer.questionId === 'main_residence' && answer.answer.startsWith('Oui'))
  const prioritizesOneChild = preview.canvas.some(answer => answer.questionId === 'protection_priority' && answer.answer === 'Un enfant en particulier')
  const hasRealEstate = preview.patrimoine.assets.some(asset => asset.category === 'immobilier')
  const hasLifeInsurance = preview.patrimoine.assets.some(asset => asset.category === 'financier' && /assurance[\s-]?vie/i.test(asset.label))
  const hasBusinessAssets = preview.patrimoine.assets.some(asset => asset.category === 'professionnel')
  const unclassifiedFamily = preview.familyMembers.filter(member => dossierHeirType(member.relationship) === null)
  const pendingDocuments = preview.documents.items.filter(document => !['obtenu', 'non_concerne'].includes(document.status))

  if (preview.family.referencePersonNeedsReview) {
    questions.push({
      id: 'reference-review',
      text: `La personne de référence de l’arbre (${preview.family.referencePersonName}) et les liens de parenté enregistrés correspondent-ils toujours à la situation déclarée ?`,
      category: 'famille',
      reason: 'La personne de référence ou l’historique de l’arbre est signalé à relire.',
    })
  }
  if (canvasDiscussions.length > 0) {
    const topics = canvasTopicLabels(canvasDiscussions.map(answer => answer.questionId))
    questions.push({
      id: 'canvas-discussion',
      text: `Quels choix examiner pour les ${canvasDiscussions.length} point${canvasDiscussions.length === 1 ? '' : 's'} Canvas marqué${canvasDiscussions.length === 1 ? '' : 's'} « à discuter » ?`,
      category: 'famille',
      reason: topics.length > 0
        ? `Sujets marqués « à discuter » : ${topics.slice(0, 3).join(' · ')}${topics.length > 3 ? '…' : ''}.`
        : `${canvasDiscussions.length} réponse${canvasDiscussions.length === 1 ? '' : 's'} du Canvas familial ${canvasDiscussions.length === 1 ? 'est marquée' : 'sont marquées'} « à discuter ».`,
    })
  }
  const differingQuestions = getDifferingCanvasQuestions(preview.canvas, preview.canvasResponses)
  if (differingQuestions.length > 0) {
    const topics = canvasTopicLabels(differingQuestions.map(question => question.questionId))
    questions.push({
      id: 'canvas-differences',
      text: `Comment clarifier les points de vue différents déclarés pour ${differingQuestions.length} question${differingQuestions.length === 1 ? '' : 's'} du Canvas ?`,
      category: 'famille',
      reason: topics.length > 0
        ? `Points de vue différents sur : ${topics.slice(0, 3).join(' · ')}${topics.length > 3 ? '…' : ''}.`
        : `${differingQuestions.length} question${differingQuestions.length === 1 ? '' : 's'} du Canvas ${differingQuestions.length === 1 ? 'présente' : 'présentent'} des réponses différentes entre les réponses partagées et personnelles.`,
    })
  }
  if (hasPriorGifts) {
    questions.push({
      id: 'prior-gifts',
      text: 'Les donations antérieures et leurs justificatifs ont-ils tous été pris en compte pour chaque bénéficiaire concerné ?',
      category: 'fiscalite',
      reason: 'Le Canvas signale des donations antérieures à rapprocher des justificatifs.',
    })
  }
  if (hasSpecialSituation) {
    questions.push({
      id: 'special-situation',
      text: 'Quelles conséquences et quelles pièces faut-il examiner pour la situation particulière décrite dans le Canvas ?',
      category: 'famille',
      reason: 'Une situation particulière est décrite dans le Canvas familial.',
    })
  }
  if (prioritizesMainResidence) {
    questions.push({
      id: 'main-residence',
      text: 'Quelles options permettent de préparer le maintien du conjoint dans la résidence principale, compte tenu des titres de propriété et du régime matrimonial ?',
      category: 'patrimoine',
      reason: 'Le maintien du conjoint dans la résidence principale est déclaré prioritaire.',
    })
  }
  if (prioritizesOneChild) {
    questions.push({
      id: 'protect-one-child',
      text: 'Quelles options et quelles limites faut-il examiner pour répondre au souhait de protéger un enfant en particulier, en tenant compte des droits des autres proches ?',
      category: 'famille',
      reason: 'La protection d’un enfant en particulier est citée comme priorité.',
    })
  }
  if (hasRealEstate) {
    questions.push({
      id: 'real-estate',
      text: 'Les titres de propriété, quotes-parts, dettes et valeurs des biens immobiliers sont-ils à jour ?',
      category: 'patrimoine',
      reason: 'Le patrimoine inventorié contient au moins un bien immobilier.',
    })
  }
  if (hasLifeInsurance) {
    questions.push({
      id: 'life-insurance',
      text: 'Pour les contrats d’assurance-vie, les clauses bénéficiaires et les dates de versement sont-elles à jour et correctement comprises ?',
      category: 'patrimoine',
      reason: 'Un contrat d’assurance-vie figure dans le patrimoine inventorié.',
    })
  }
  if (hasBusinessAssets) {
    questions.push({
      id: 'business-assets',
      text: 'Quels régimes, évaluations et justificatifs faut-il examiner pour les actifs professionnels ?',
      category: 'patrimoine',
      reason: 'Le patrimoine inventorié contient au moins un actif professionnel.',
    })
  }
  if (unclassifiedFamily.length > 0) {
    const names = unclassifiedFamily.slice(0, 3).map(member => `${member.name} (${member.relationship})`).join(', ')
    questions.push({
      id: 'unclassified-family',
      text: 'Les proches enregistrés hors des catégories modélisées par cette estimation ont-ils des droits ou un rôle à signaler au notaire ?',
      category: 'famille',
      reason: `${unclassifiedFamily.length} proche${unclassifiedFamily.length === 1 ? '' : 's'} hors des catégories modélisées : ${names}${unclassifiedFamily.length > 3 ? '…' : ''}.`,
    })
  }
  if (pendingDocuments.length > 0) {
    const names = pendingDocuments.slice(0, 3).map(document => document.name).join(', ')
    const more = pendingDocuments.length > 3 ? ` et ${pendingDocuments.length - 3} autre${pendingDocuments.length - 3 === 1 ? '' : 's'}` : ''
    questions.push({
      id: 'pending-documents',
      text: `Quelles pièces manquantes apporter ou demander (${names}${more}) ?`,
      category: 'documents',
      reason: `${pendingDocuments.length} pièce${pendingDocuments.length === 1 ? '' : 's'} ${pendingDocuments.length === 1 ? 'n’est pas' : 'ne sont pas'} encore obtenue${pendingDocuments.length === 1 ? '' : 's'} ou déclarée${pendingDocuments.length === 1 ? '' : 's'} non concernée${pendingDocuments.length === 1 ? '' : 's'}.`,
    })
  }
  if (questions.length === 0) {
    questions.push({
      id: 'general',
      text: 'Les valeurs, dates et informations familiales de cette synthèse sont-elles suffisantes pour examiner les options de transmission ?',
      category: 'organisation',
      reason: 'Question générale pour vérifier que le dossier rassemble les informations utiles.',
    })
  }

  return questions
}

/** Plain-text questions kept for the dossier page and PDF. */
export function buildNotaryQuestions(preview: NotaryDossierData): string[] {
  return getSuggestedNotaryQuestions(preview).map(question => question.text)
}

export function getAppointmentReadiness(dossier: NotaryDossierData): NotaryReadinessItem[] {
  const items: NotaryReadinessItem[] = []

  if (dossier.familyMembers.length === 0) {
    items.push({
      id: 'family',
      label: 'Structure familiale',
      status: 'missing',
      detail: 'Aucune personne enregistrée dans l’arbre familial.',
      actionLabel: 'Structurer ma famille',
      to: '/arbre-familial',
    })
  } else if (dossier.family.referencePersonNeedsReview) {
    items.push({
      id: 'family',
      label: 'Structure familiale',
      status: 'attention',
      detail: `La personne de référence (${dossier.family.referencePersonName}) et les liens familiaux sont à relire.`,
      actionLabel: 'Relire l’arbre familial',
      to: '/arbre-familial',
    })
  } else {
    items.push({
      id: 'family',
      label: 'Structure familiale',
      status: 'ready',
      detail: `${dossier.familyMembers.length} personne${dossier.familyMembers.length === 1 ? '' : 's'} enregistrée${dossier.familyMembers.length === 1 ? '' : 's'} autour de ${dossier.family.referencePersonName}.`,
      actionLabel: 'Voir la structure familiale',
      to: '/arbre-familial',
    })
  }

  const activeAssets = dossier.patrimoine.assets.filter(asset => asset.category !== 'dette')
  if (dossier.patrimoine.assets.length === 0 || (dossier.patrimoine.totalActif === 0 && dossier.patrimoine.totalPassif === 0)) {
    items.push({
      id: 'patrimoine',
      label: 'Patrimoine',
      status: 'missing',
      detail: 'Le patrimoine n’est pas encore inventorié.',
      actionLabel: 'Inventorier mes biens',
      to: '/patrimoine',
    })
  } else if (dossier.patrimoine.total <= 0) {
    items.push({
      id: 'patrimoine',
      label: 'Patrimoine',
      status: 'attention',
      detail: `Actif ${fmtEUR(dossier.patrimoine.totalActif)} − passif ${fmtEUR(dossier.patrimoine.totalPassif)} : patrimoine net ${fmtEUR(dossier.patrimoine.total)} à vérifier.`,
      actionLabel: 'Vérifier l’inventaire',
      to: '/patrimoine',
    })
  } else {
    items.push({
      id: 'patrimoine',
      label: 'Patrimoine',
      status: 'ready',
      detail: `${activeAssets.length} bien${activeAssets.length === 1 ? '' : 's'} ou actif${activeAssets.length === 1 ? '' : 's'} · patrimoine net ${fmtEUR(dossier.patrimoine.total)}.`,
      actionLabel: 'Vérifier l’inventaire',
      to: '/patrimoine',
    })
  }

  const pendingDocuments = dossier.documents.items.filter(document => !['obtenu', 'non_concerne'].includes(document.status))
  if (dossier.documents.total === 0) {
    items.push({
      id: 'documents',
      label: 'Documents',
      status: 'missing',
      detail: 'Aucune pièce suivie pour le moment.',
      actionLabel: 'Ajouter mes documents',
      to: '/documents',
    })
  } else if (pendingDocuments.length > 0) {
    items.push({
      id: 'documents',
      label: 'Documents',
      status: 'attention',
      detail: `${pendingDocuments.length} pièce${pendingDocuments.length === 1 ? '' : 's'} à réunir ou demander · ${dossier.documents.obtained} obtenue${dossier.documents.obtained === 1 ? '' : 's'} sur ${dossier.documents.total}.`,
      actionLabel: 'Voir les pièces à rassembler',
      to: '/documents',
    })
  } else {
    items.push({
      id: 'documents',
      label: 'Documents',
      status: 'ready',
      detail: `${dossier.documents.total} pièce${dossier.documents.total === 1 ? '' : 's'} suivie${dossier.documents.total === 1 ? '' : 's'}, obtenue${dossier.documents.total === 1 ? '' : 's'} ou déclarée${dossier.documents.total === 1 ? '' : 's'} non concernée${dossier.documents.total === 1 ? '' : 's'}.`,
      actionLabel: 'Voir les documents',
      to: '/documents',
    })
  }

  const canvasDiscussions = dossier.canvas.filter(answer => answer.agreementStatus === 'needs_discussion')
  const differingQuestions = getDifferingCanvasQuestions(dossier.canvas, dossier.canvasResponses)
  if (dossier.canvas.length === 0) {
    items.push({
      id: 'canvas',
      label: 'Canvas familial',
      status: 'missing',
      detail: 'Le Canvas familial n’est pas encore renseigné.',
      actionLabel: 'Ouvrir le Canvas familial',
      to: '/canvas-familial',
    })
  } else if (canvasDiscussions.length > 0 || differingQuestions.length > 0) {
    const parts: string[] = []
    if (canvasDiscussions.length > 0) parts.push(`${canvasDiscussions.length} point${canvasDiscussions.length === 1 ? '' : 's'} marqué${canvasDiscussions.length === 1 ? '' : 's'} « à discuter »`)
    if (differingQuestions.length > 0) parts.push(`${differingQuestions.length} question${differingQuestions.length === 1 ? '' : 's'} avec des points de vue différents`)
    items.push({
      id: 'canvas',
      label: 'Canvas familial',
      status: 'attention',
      detail: `${parts.join(' · ')}.`,
      actionLabel: 'Revoir les réponses du Canvas',
      to: '/canvas-familial',
    })
  } else {
    items.push({
      id: 'canvas',
      label: 'Canvas familial',
      status: 'ready',
      detail: `${dossier.canvas.length} réponse${dossier.canvas.length === 1 ? '' : 's'} partagée${dossier.canvas.length === 1 ? '' : 's'}, aucun point marqué à discuter.`,
      actionLabel: 'Voir le Canvas familial',
      to: '/canvas-familial',
    })
  }

  if (dossier.checklist.total === 0) {
    items.push({
      id: 'checklist',
      label: 'Checklist',
      status: 'missing',
      detail: 'Aucune étape de préparation suivie.',
      actionLabel: 'Ouvrir la checklist',
      to: '/checklist',
    })
  } else if (dossier.checklist.completed < dossier.checklist.total) {
    items.push({
      id: 'checklist',
      label: 'Checklist',
      status: 'attention',
      detail: `${dossier.checklist.completed} sur ${dossier.checklist.total} étape${dossier.checklist.total === 1 ? '' : 's'} cochée${dossier.checklist.completed === 1 ? '' : 's'}.`,
      actionLabel: 'Continuer la checklist',
      to: '/checklist',
    })
  } else {
    items.push({
      id: 'checklist',
      label: 'Checklist',
      status: 'ready',
      detail: `${dossier.checklist.total} étape${dossier.checklist.total === 1 ? '' : 's'} sur ${dossier.checklist.total} cochée${dossier.checklist.total === 1 ? '' : 's'}.`,
      actionLabel: 'Voir la checklist',
      to: '/checklist',
    })
  }

  return items
}

export function createDefaultAppointmentState(dossier: NotaryDossierData): NotaryAppointmentState {
  return {
    version: 1,
    date: '',
    time: '',
    notaryName: '',
    place: '',
    participants: '',
    goal: 'options',
    customGoal: '',
    selectedQuestionIds: getSuggestedNotaryQuestions(dossier).map(question => question.id),
    customQuestions: [],
    questionNotes: {},
    voicedQuestionIds: [],
    documentsToBringIds: dossier.documents.items
      .filter(document => document.status !== 'non_concerne')
      .map(document => document.id),
    decisions: '',
    nextSteps: '',
    nextAppointmentDate: '',
    updatedAt: '',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string' && item.length <= 500)
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(item => typeof item === 'string')
}

export function parseNotaryAppointmentState(raw: string): NotaryAppointmentState | null {
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value) || value.version !== 1) return null
    if (typeof value.date !== 'string' || (value.date !== '' && !isValidAppointmentDate(value.date))) return null
    if (typeof value.time !== 'string' || !isValidAppointmentTime(value.time)) return null
    if (typeof value.nextAppointmentDate !== 'string'
      || (value.nextAppointmentDate !== '' && !isValidAppointmentDate(value.nextAppointmentDate))) return null
    const textFields = ['notaryName', 'place', 'participants', 'customGoal', 'decisions', 'nextSteps', 'updatedAt']
    if (textFields.some(field => typeof value[field] !== 'string')) return null
    if (!APPOINTMENT_GOALS.some(goal => goal.id === value.goal)) return null
    if (!isStringArray(value.selectedQuestionIds)
      || !isStringArray(value.voicedQuestionIds)
      || !isStringArray(value.documentsToBringIds)
      || !isStringRecord(value.questionNotes)) return null
    if (!Array.isArray(value.customQuestions) || value.customQuestions.length > MAX_CUSTOM_QUESTIONS) return null
    const customQuestions: CustomNotaryQuestion[] = []
    for (const item of value.customQuestions) {
      if (!isRecord(item)
        || typeof item.id !== 'string' || item.id.length === 0 || item.id.length > 120
        || typeof item.text !== 'string' || item.text.trim().length === 0
        || item.text.length > MAX_CUSTOM_QUESTION_LENGTH) {
        return null
      }
      customQuestions.push({ id: item.id, text: item.text })
    }

    return {
      version: 1,
      date: value.date,
      time: value.time,
      notaryName: value.notaryName as string,
      place: value.place as string,
      participants: value.participants as string,
      goal: value.goal as AppointmentGoal,
      customGoal: value.customGoal as string,
      selectedQuestionIds: [...new Set(value.selectedQuestionIds)],
      customQuestions,
      questionNotes: { ...value.questionNotes },
      voicedQuestionIds: [...new Set(value.voicedQuestionIds)],
      documentsToBringIds: [...new Set(value.documentsToBringIds)],
      decisions: value.decisions as string,
      nextSteps: value.nextSteps as string,
      nextAppointmentDate: value.nextAppointmentDate,
      updatedAt: value.updatedAt as string,
    }
  } catch {
    return null
  }
}

export function buildNotaryBrief(
  dossier: NotaryDossierData,
  state: NotaryAppointmentState,
  generatedAt: Date = new Date(),
): NotaryBrief {
  const suggestions = getSuggestedNotaryQuestions(dossier)
  const selectedQuestionIds = new Set(state.selectedQuestionIds)
  const voicedQuestionIds = new Set(state.voicedQuestionIds)
  const selectedDocumentIds = new Set(state.documentsToBringIds)
  const readiness = getAppointmentReadiness(dossier)

  const questions: NotaryBriefQuestion[] = [
    ...suggestions
      .filter(question => selectedQuestionIds.has(question.id))
      .map(question => ({
        id: question.id,
        text: question.text,
        notes: (state.questionNotes[question.id] ?? '').trim(),
        asked: voicedQuestionIds.has(question.id),
        custom: false,
        categoryLabel: QUESTION_CATEGORY_LABELS[question.category],
      })),
    ...state.customQuestions.map(question => ({
      id: question.id,
      text: question.text,
      notes: (state.questionNotes[question.id] ?? '').trim(),
      asked: voicedQuestionIds.has(question.id),
      custom: true,
      categoryLabel: null,
    })),
  ]

  const documents: NotaryBriefDocument[] = dossier.documents.items
    .filter(document => selectedDocumentIds.has(document.id))
    .map(document => ({
      id: document.id,
      name: document.name,
      categoryLabel: DOCUMENT_CATEGORY_LABELS[document.category] ?? document.category,
      statusLabel: DOCUMENT_STATUS_LABELS[document.status] ?? document.status,
      ready: document.status === 'obtenu',
    }))

  return {
    familyName: dossier.family.name,
    generatedAt: generatedAt.toISOString(),
    dateLabel: state.date ? formatLongDate(state.date) : null,
    timeLabel: state.time || null,
    notaryName: state.notaryName.trim(),
    place: state.place.trim(),
    participants: state.participants.trim(),
    goalLabel: getGoalLabel(state),
    familyReference: dossier.family.referencePersonName,
    familyMembers: dossier.familyMembers.map(member => ({
      name: member.name,
      relationshipLabel: relationshipLabel(member.relationship),
    })),
    patrimoine: {
      total: dossier.patrimoine.total,
      totalActif: dossier.patrimoine.totalActif,
      totalPassif: dossier.patrimoine.totalPassif,
      assets: dossier.patrimoine.assets.map(asset => ({
        name: asset.label,
        categoryLabel: ASSET_CATEGORY_LABELS[asset.category] ?? asset.category,
        value: toAmount(asset.value),
        isDebt: asset.category === 'dette',
      })),
    },
    readiness,
    questions,
    documents,
    decisions: state.decisions.trim(),
    nextSteps: state.nextSteps.trim(),
    nextAppointmentLabel: state.nextAppointmentDate ? formatLongDate(state.nextAppointmentDate) : null,
    stats: {
      readyCount: readiness.filter(item => item.status === 'ready').length,
      readinessCount: readiness.length,
      questionCount: questions.length,
      askedCount: questions.filter(question => question.asked).length,
      documentCount: documents.length,
      pendingDocumentCount: documents.filter(document => !document.ready).length,
    },
    disclaimer: NOTARY_APPOINTMENT_DISCLAIMER,
  }
}
