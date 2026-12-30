import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  FileDown,
  Loader2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Save,
  Trash2,
  Mail,
  Link as LinkIcon,
} from 'lucide-react'
import {
  exportApi,
  dossierShare,
  type DossierExport,
  type SavedDossierScenario,
  type SavedDossierScenarioSnapshot,
} from '../lib/api'
import {
  computeSuccession,
  HEIR_LABELS,
  type PriorDonation,
  fmtEUR,
  TAX_RULES_VERIFIED_AT,
} from '../lib/tax-engine'
import { buildDossierSuccessionInput, dossierHeirType } from '../lib/dossier-succession'
import { getDifferingCanvasQuestions } from '../lib/canvas-responses'
import { useAuth } from '../lib/AuthContext'

const CANVAS_QUESTIONS: Record<string, string> = {
  'values-core_values': 'Quelles sont les valeurs les plus importantes de votre famille ?',
  'values-transmission_goal': 'Quel est l’objectif principal de votre transmission ?',
  'values-family_story': 'Y a-t-il une histoire familiale à préserver ?',
  'family-family_situation': 'Quelle est votre situation matrimoniale ?',
  'family-children_desc': 'Décrivez brièvement la situation de vos enfants.',
  'family-children_other_union': 'Les enfants concernés sont-ils tous issus de la même union ?',
  'family-special_situations': 'Y a-t-il des situations particulières à prendre en compte ?',
  'housing-main_residence': 'Le conjoint doit-il pouvoir rester dans la résidence principale ?',
  'housing-key_assets': 'Quels biens ont une importance particulière ?',
  'housing-asset_wishes': 'Avez-vous des souhaits spécifiques pour certains biens ?',
  'protection-protection_priority': 'Qui souhaitez-vous protéger en priorité ?',
  'protection-existing_donations': 'Avez-vous déjà réalisé des donations ?',
  'protection-concerns': 'Quelles sont vos principales inquiétudes ?',
  'communication-family_discussion': 'Avez-vous déjà abordé la transmission en famille ?',
  'communication-alignment_level': 'Quel est le niveau d’alignement déclaré dans la famille ?',
  'communication-additional_notes': 'Commentaires ou précisions complémentaires',
}

const ASSET_CATEGORIES: Record<string, string> = {
  immobilier: 'Immobilier',
  financier: 'Financier',
  professionnel: 'Professionnel',
  autre: 'Autre',
  dette: 'Dettes & Passif',
}

const PRIOR_DONATION_REGIMES = ['ordinaire', '790G', '790Abis', 'inconnu'] as const

function emptyPriorDonation(): PriorDonation {
  return { regime: 'ordinaire', date: '', montant: 0, droitsPayes: null }
}

function priorDonationIsIncomplete(donation: PriorDonation): boolean {
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(donation.date)
    ? new Date(`${donation.date}T00:00:00.000Z`)
    : null
  return donation.regime === 'inconnu'
    || !parsedDate
    || Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== donation.date
    || donation.date > new Date().toISOString().slice(0, 10)
    || !Number.isFinite(donation.montant)
    || donation.montant <= 0
    || (donation.regime === 'ordinaire' && (!Number.isFinite(donation.droitsPayes) || (donation.droitsPayes ?? -1) < 0))
}

function localDateInputValue(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatFrenchDateOnly(value: string): string {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00.000Z`) : null
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return value || 'date non conservée'
  return parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function buildNotaryQuestions(preview: DossierExport): string[] {
  const questions: string[] = []
  const canvasDiscussions = preview.canvas.filter(answer => answer.agreementStatus === 'needs_discussion')
  const hasPriorGifts = preview.canvas.some(answer => answer.questionId === 'existing_donations'
    && answer.answer.trim().length > 0 && answer.answer !== 'Non, aucune')
  const hasSpecialSituation = preview.canvas.some(answer => answer.questionId === 'special_situations' && answer.answer.trim().length > 0)
  const prioritizesMainResidence = preview.canvas.some(answer => answer.questionId === 'main_residence' && answer.answer.startsWith('Oui'))
  const prioritizesOneChild = preview.canvas.some(answer => answer.questionId === 'protection_priority' && answer.answer === 'Un enfant en particulier')
  const hasRealEstate = preview.patrimoine.assets.some(asset => asset.category === 'immobilier')
  const hasLifeInsurance = preview.patrimoine.assets.some(asset => asset.category === 'financier' && /assurance[\s-]?vie/i.test(asset.label))
  const hasBusinessAssets = preview.patrimoine.assets.some(asset => asset.category === 'professionnel')
  const hasUnclassifiedFamily = preview.familyMembers.some(member => dossierHeirType(member.relationship) === null)
  const pendingDocuments = preview.documents.items.filter(document => !['obtenu', 'non_concerne'].includes(document.status))

  if (preview.family.referencePersonNeedsReview) {
    questions.push(`La personne de référence de l’arbre (${preview.family.referencePersonName}) et les liens de parenté enregistrés correspondent-ils toujours à la situation déclarée ?`)
  }
  if (canvasDiscussions.length > 0) {
    questions.push(`Quels choix examiner pour les ${canvasDiscussions.length} point${canvasDiscussions.length === 1 ? '' : 's'} Canvas marqué${canvasDiscussions.length === 1 ? '' : 's'} « à discuter » ?`)
  }
  const differingQuestionCount = getDifferingCanvasQuestions(preview.canvas, preview.canvasResponses).length
  if (differingQuestionCount > 0) {
    questions.push(`Comment clarifier les points de vue différents déclarés pour ${differingQuestionCount} question${differingQuestionCount === 1 ? '' : 's'} du Canvas ?`)
  }
  if (hasPriorGifts) {
    questions.push('Les donations antérieures et leurs justificatifs ont-ils tous été pris en compte pour chaque bénéficiaire concerné ?')
  }
  if (hasSpecialSituation) {
    questions.push('Quelles conséquences et quelles pièces faut-il examiner pour la situation particulière décrite dans le Canvas ?')
  }
  if (prioritizesMainResidence) {
    questions.push('Quelles options permettent de préparer le maintien du conjoint dans la résidence principale, compte tenu des titres de propriété et du régime matrimonial ?')
  }
  if (prioritizesOneChild) {
    questions.push('Quelles options et quelles limites faut-il examiner pour répondre au souhait de protéger un enfant en particulier, en tenant compte des droits des autres proches ?')
  }
  if (hasRealEstate) {
    questions.push('Les titres de propriété, quotes-parts, dettes et valeurs des biens immobiliers sont-ils à jour ?')
  }
  if (hasLifeInsurance) {
    questions.push('Pour les contrats d’assurance-vie, les clauses bénéficiaires et les dates de versement sont-elles à jour et correctement comprises ?')
  }
  if (hasBusinessAssets) {
    questions.push('Quels régimes, évaluations et justificatifs faut-il examiner pour les actifs professionnels ?')
  }
  if (hasUnclassifiedFamily) {
    questions.push('Les proches enregistrés hors des catégories modélisées par cette estimation ont-ils des droits ou un rôle à signaler au notaire ?')
  }
  if (pendingDocuments.length > 0) {
    const names = pendingDocuments.slice(0, 3).map(document => document.name).join(', ')
    const more = pendingDocuments.length > 3 ? ` et ${pendingDocuments.length - 3} autre${pendingDocuments.length - 3 === 1 ? '' : 's'}` : ''
    questions.push(`Quelles pièces manquantes apporter ou demander (${names}${more}) ?`)
  }
  if (questions.length === 0) {
    questions.push('Les valeurs, dates et informations familiales de cette synthèse sont-elles suffisantes pour examiner les options de transmission ?')
  }

  return questions
}

export default function ExportDossier() {
  const { canEditFamily } = useAuth()
  const location = useLocation()
  const autoLoadRequested = useRef(false)
  const [loading, setLoading] = useState(false)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const [preview, setPreview] = useState<DossierExport | null>(null)
  const [error, setError] = useState('')
  const [dateReference, setDateReference] = useState(() => localDateInputValue())
  const [enfantsHandicapes, setEnfantsHandicapes] = useState<Record<string, boolean>>({})
  const [donationsAnterieuresEnfants, setDonationsAnterieuresEnfants] = useState<Record<string, PriorDonation[]>>({})
  const [includedOtherHeirs, setIncludedOtherHeirs] = useState<Record<string, boolean>>({})
  const [otherHeirDisability, setOtherHeirDisability] = useState<Record<string, boolean>>({})
  const [otherHeirExemption, setOtherHeirExemption] = useState<Record<string, 'oui' | 'non' | 'incertain'>>({})
  const [otherHeirHistories, setOtherHeirHistories] = useState<Record<string, PriorDonation[]>>({})
  const [savedScenarios, setSavedScenarios] = useState<SavedDossierScenario[]>([])
  const [scenariosLoading, setScenariosLoading] = useState(false)
  const [savingScenario, setSavingScenario] = useState(false)
  const [deletingScenarioId, setDeletingScenarioId] = useState<string | null>(null)
  const [confirmingScenarioDeleteId, setConfirmingScenarioDeleteId] = useState<string | null>(null)
  const [scenarioName, setScenarioName] = useState('')
  const [scenarioError, setScenarioError] = useState('')
  const [scenarioListError, setScenarioListError] = useState('')
  const [scenarioActionMessage, setScenarioActionMessage] = useState('')
  const [scenarioRestoredMessage, setScenarioRestoredMessage] = useState('')
  const [shareLink, setShareLink] = useState<{ id: string; token: string; url: string } | null>(null)
  const [creatingShare, setCreatingShare] = useState(false)
  const [shareError, setShareError] = useState('')

  const dossierChildren = preview?.familyMembers.filter(m => dossierHeirType(m.relationship) === 'enfant') ?? []
  const dossierOtherHeirs = preview?.familyMembers.filter(m => {
    const type = dossierHeirType(m.relationship)
    return type !== null && type !== 'conjoint' && type !== 'enfant'
  }) ?? []
  const unclassifiedMembers = preview?.familyMembers.filter(m => dossierHeirType(m.relationship) === null) ?? []
  const selectedOtherHeirs = dossierOtherHeirs.filter(member => includedOtherHeirs[member.id])
  const childHistories = dossierChildren.map(child => donationsAnterieuresEnfants[child.id] ?? [])
  const childDisability = dossierChildren.map(child => enfantsHandicapes[child.id] ?? false)
  const allIncludedHistories = [
    ...childHistories,
    ...selectedOtherHeirs.map(member => otherHeirHistories[member.id] ?? []),
  ]
  const hasIncompleteHistory = allIncludedHistories.some(history => history.some(priorDonationIsIncomplete))
  const parsedDateReference = /^\d{4}-\d{2}-\d{2}$/.test(dateReference) ? new Date(`${dateReference}T00:00:00.000Z`) : null
  const hasInvalidDateReference = !parsedDateReference || Number.isNaN(parsedDateReference.getTime())
    || parsedDateReference.toISOString().slice(0, 10) !== dateReference
    || dateReference > localDateInputValue()
  const hasHistoryAfterReference = allIncludedHistories.some(history => history.some(gift => gift.date && gift.date >= dateReference))
  const canvasDiscussions = preview?.canvas.filter(answer => answer.agreementStatus === 'needs_discussion') ?? []
  const canvasAgreements = preview?.canvas.filter(answer => answer.agreementStatus === 'agreed').length ?? 0
  const differingCanvasQuestionCount = preview ? getDifferingCanvasQuestions(preview.canvas, preview.canvasResponses).length : 0
  const documentsNotApplicable = preview?.documents.items.filter(document => document.status === 'non_concerne').length ?? 0
  const notaryQuestions = preview ? buildNotaryQuestions(preview) : []
  const successionEstimate = preview
    ? computeSuccession(buildDossierSuccessionInput({
        montant: preview.patrimoine.total,
        dateReference,
        members: preview.familyMembers,
        childHistories,
        childDisability,
        includedOtherHeirs,
        otherHeirHistories,
        otherHeirDisability,
        otherHeirExemption,
      }))
    : null
  const taxInputIssue = hasInvalidDateReference
    ? 'Choisissez une date de référence valide qui ne soit pas dans le futur.'
    : hasHistoryAfterReference
      ? 'Les dates de donation doivent précéder la date de référence du décès.'
      : hasIncompleteHistory
        ? 'Complétez ou supprimez les lignes de donation incomplètes avant de consulter le résultat.'
        : ''
  const canSaveScenario = Boolean(preview && preview.patrimoine.total > 0 && !taxInputIssue
    && !preview.family.referencePersonNeedsReview
    && successionEstimate && !successionEstimate.unsupportedReason && successionEstimate.heirs.length > 0)

  function updateChildHistory(childId: string, update: (history: PriorDonation[]) => PriorDonation[]) {
    setDonationsAnterieuresEnfants(current => ({
      ...current,
      [childId]: update(current[childId] ?? []),
    }))
  }

  function updateOtherHeirHistory(memberId: string, update: (history: PriorDonation[]) => PriorDonation[]) {
    setOtherHeirHistories(current => ({ ...current, [memberId]: update(current[memberId] ?? []) }))
  }

  const loadSavedScenarios = useCallback(async () => {
    setScenariosLoading(true)
    setScenarioListError('')
    try {
      setSavedScenarios(await exportApi.listScenarios())
    } catch (err) {
      setScenarioListError(err instanceof Error ? err.message : 'Impossible de charger les scénarios enregistrés.')
    } finally {
      setScenariosLoading(false)
    }
  }, [])

  const loadPreview = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await exportApi.getDossier()
      setPreview(data)
      void loadSavedScenarios()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement.')
    }
    setLoading(false)
  }, [loadSavedScenarios])

  useEffect(() => {
    const supportedDossierAnchors = ['#prior-donations', '#notary-questions-heading']
    const shouldLoadPreview = location.hash === '' || supportedDossierAnchors.includes(location.hash)
    if (shouldLoadPreview && !preview && !loading && !error && !autoLoadRequested.current) {
      autoLoadRequested.current = true
      void loadPreview()
    }
  }, [location.hash, preview, loading, error, loadPreview])

  useEffect(() => {
    if (!preview) return
    const targetId = location.hash.slice(1)
    if (!['prior-donations', 'notary-questions-heading'].includes(targetId)) return
    const target = document.getElementById(targetId)
    if (!target) return
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      target.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location.hash, preview])

  async function saveScenario() {
    if (!preview || !successionEstimate || !canSaveScenario) return
    setSavingScenario(true)
    setScenarioError('')
    setScenarioActionMessage('')
    const includedBeneficiaries = preview.familyMembers.filter(member => {
      const type = dossierHeirType(member.relationship)
      return type === 'conjoint' || type === 'enfant' || selectedOtherHeirs.some(other => other.id === member.id)
    })
    const snapshot: SavedDossierScenarioSnapshot = {
      version: 1,
      dateReference,
      referencePersonName: preview.family.referencePersonName,
      referencePersonNeedsReview: preview.family.referencePersonNeedsReview,
      taxRulesVerifiedAt: TAX_RULES_VERIFIED_AT,
      patrimoineNet: preview.patrimoine.total,
      assumptions: { conjointOption: 'pleine_propriete', conjointAge: 65, allChildrenCommon: false },
      members: preview.familyMembers.map(({ id, name, relationship }) => ({ id, name, relationship })),
      beneficiaries: includedBeneficiaries.map(({ id, name, relationship }) => ({ id, name, relationship })),
      childHistoriesByMember: Object.fromEntries(dossierChildren.map(child => [child.id, donationsAnterieuresEnfants[child.id] ?? []])),
      childDisabilityByMember: Object.fromEntries(dossierChildren.map(child => [child.id, enfantsHandicapes[child.id] ?? false])),
      includedOtherHeirIds: selectedOtherHeirs.map(member => member.id),
      otherHeirHistoriesByMember: Object.fromEntries(selectedOtherHeirs.map(member => [member.id, otherHeirHistories[member.id] ?? []])),
      otherHeirDisabilityByMember: Object.fromEntries(selectedOtherHeirs.map(member => [member.id, otherHeirDisability[member.id] ?? false])),
      otherHeirExemptionByMember: Object.fromEntries(selectedOtherHeirs
        .filter(member => dossierHeirType(member.relationship) === 'frere_soeur')
        .map(member => [member.id, otherHeirExemption[member.id] ?? 'incertain'])),
      result: {
        totalDroits: successionEstimate.totalDroits,
        heirs: successionEstimate.heirs.map(({ type, label, partBrute, droitsTotal }) => ({ type, label, partBrute, droitsTotal })),
      },
    }
    const defaultName = `Scénario du ${new Date().toLocaleDateString('fr-FR')}`
    try {
      const saved = await exportApi.saveScenario({ name: scenarioName.trim() || defaultName, snapshot })
      setSavedScenarios(current => [saved, ...current].slice(0, 20))
      setScenarioName('')
      setScenarioActionMessage(`Scénario « ${saved.name} » enregistré et partagé dans l’espace familial.`)
    } catch (err) {
      setScenarioError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce scénario.')
    } finally {
      setSavingScenario(false)
    }
  }

  function restoreScenarioSettings(scenario: SavedDossierScenario) {
    if (!preview) return
    const savedMembers = [...scenario.snapshot.members].sort((a, b) => a.id.localeCompare(b.id))
    const currentMembers = [...preview.familyMembers].sort((a, b) => a.id.localeCompare(b.id))
    const sameFamilyComposition = !preview.family.referencePersonNeedsReview
      && scenario.snapshot.referencePersonNeedsReview !== true
      && scenario.snapshot.referencePersonName === preview.family.referencePersonName
      && savedMembers.length === currentMembers.length
      && savedMembers.every((member, index) => member.id === currentMembers[index]?.id
        && member.relationship === currentMembers[index]?.relationship)
    if (!sameFamilyComposition) {
      setScenarioRestoredMessage('La composition familiale, la personne de référence ou les liens déclarés ont changé depuis cet instantané. Ses réglages ne peuvent pas être repris sans risque de les appliquer aux mauvaises personnes.')
      return
    }

    setDateReference(scenario.snapshot.dateReference)
    setDonationsAnterieuresEnfants(scenario.snapshot.childHistoriesByMember)
    setEnfantsHandicapes(scenario.snapshot.childDisabilityByMember)
    setIncludedOtherHeirs(Object.fromEntries(scenario.snapshot.includedOtherHeirIds.map(id => [id, true])))
    setOtherHeirHistories(scenario.snapshot.otherHeirHistoriesByMember)
    setOtherHeirDisability(scenario.snapshot.otherHeirDisabilityByMember)
    setOtherHeirExemption(scenario.snapshot.otherHeirExemptionByMember)
    setScenarioRestoredMessage(`Réglages de « ${scenario.name} » repris. Le résultat ci-dessus est recalculé avec le patrimoine familial actuel (${fmtEUR(preview.patrimoine.total)}), qui peut différer de l’instantané (${fmtEUR(scenario.snapshot.patrimoineNet)}).`)
  }

  async function deleteScenario(scenario: SavedDossierScenario) {
    if (deletingScenarioId) return
    setDeletingScenarioId(scenario.id)
    setConfirmingScenarioDeleteId(null)
    setScenarioError('')
    setScenarioActionMessage('')
    try {
      await exportApi.deleteScenario(scenario.id)
      setSavedScenarios(current => current.filter(item => item.id !== scenario.id))
      setScenarioActionMessage(`Scénario « ${scenario.name} » supprimé de l’espace familial.`)
    } catch (err) {
      setScenarioError(err instanceof Error ? err.message : 'Impossible de supprimer ce scénario.')
    } finally {
      setDeletingScenarioId(null)
    }
  }

  async function generatePDF() {
    if (!preview || generatingPdf) return
    setGeneratingPdf(true)
    setPdfError('')
    try {
      const { jsPDF } = await import('jspdf')
      buildPDF(jsPDF)
    } catch {
      setPdfError('Le PDF n’a pas pu être généré. Réessayez ou actualisez l’aperçu du dossier.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  async function createShareLink() {
    if (!preview) return
    setCreatingShare(true)
    setShareError('')
    try {
      const result = await dossierShare.create({
        title: `Dossier — ${preview.family.name}`,
      })
      setShareLink({
        id: result.id,
        token: result.token,
        url: result.url,
      })
    } catch {
      setShareError("Impossible de créer le lien de partage. Réessayez plus tard.")
    } finally {
      setCreatingShare(false)
    }
  }

  function buildPDF(JsPDF: typeof import('jspdf').jsPDF) {
    if (!preview) return

    const doc = new JsPDF('p', 'mm', 'a4')
    const pageWidth = 210
    const margin = 20
    const contentWidth = pageWidth - 2 * margin
    let y = 20

    function addPage() {
      doc.addPage()
      y = 20
    }

    function checkSpace(needed: number) {
      if (y + needed > 275) addPage()
    }

    function addBookmark(title: string) {
      doc.outline.add(null, title, { pageNumber: doc.getCurrentPageInfo().pageNumber })
    }

    // ── Cover page ──
    doc.setFillColor(15, 23, 42) // navy-900
    doc.rect(0, 0, pageWidth, 297, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFontSize(36)
    doc.setFont('helvetica', 'bold')
    doc.text('LÈGUE FACILE', pageWidth / 2, 100, { align: 'center' })

    doc.setFontSize(14)
    doc.setFont('helvetica', 'normal')
    doc.text('Dossier de préparation patrimoniale', pageWidth / 2, 115, { align: 'center' })

    doc.setFontSize(11)
    doc.setTextColor(200, 200, 200)
    doc.text(`Préparé pour : ${preview.user.name}`, pageWidth / 2, 145, { align: 'center' })
    doc.text(`Famille : ${preview.family.name}`, pageWidth / 2, 153, { align: 'center' })
    doc.text(`Généré le : ${new Date(preview.generatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`, pageWidth / 2, 161, { align: 'center' })

    doc.setFontSize(9)
    doc.setTextColor(150, 150, 150)
    doc.text('Ce document est préparatoire. Il ne constitue pas un conseil juridique ou fiscal.', pageWidth / 2, 250, { align: 'center' })
    doc.text('Consultez un notaire pour toute décision de transmission.', pageWidth / 2, 256, { align: 'center' })

    // ── Page 2: Résumé ──
    addPage()
    addBookmark('Résumé du dossier')
    doc.setTextColor(15, 23, 42)
    doc.setFontSize(22)
    doc.setFont('helvetica', 'bold')
    doc.text('Résumé du dossier', margin, y)
    y += 15

    doc.setFontSize(11)
    doc.setFont('helvetica', 'normal')
    const summaryLines = [
      `Patrimoine net : ${fmtEUR(preview.patrimoine.total)}${preview.patrimoine.totalPassif > 0 ? ` (actif ${fmtEUR(preview.patrimoine.totalActif)} − passif ${fmtEUR(preview.patrimoine.totalPassif)})` : ''}`,
      `Biens inventoriés : ${preview.patrimoine.assets.filter(a => a.category !== 'dette').length}${preview.patrimoine.assets.filter(a => a.category === 'dette').length > 0 ? ` + ${preview.patrimoine.assets.filter(a => a.category === 'dette').length} dette(s)` : ''}`,
      `Questions canvas complétées : ${preview.canvas.length}`,
      `Points Canvas à discuter : ${preview.canvas.filter(answer => answer.agreementStatus === 'needs_discussion').length}`,
      `Accords signalés : ${preview.canvas.filter(answer => answer.agreementStatus === 'agreed').length}`,
      `Checklist : ${preview.checklist.completed} / ${preview.checklist.total} (${preview.checklist.progress}%)`,
      `Documents : ${preview.documents.obtained} obtenus · ${documentsNotApplicable} non concernés / ${preview.documents.total} suivis`,
      ...(preview.family.referencePersonNeedsReview ? ['Simulation successorale non incluse : les relations familiales doivent être relues.'] : []),
    ]

    summaryLines.forEach((line) => {
      doc.text(line, margin, y)
      y += 8
    })

    checkSpace(20)
    y += 4
    addBookmark('Questions à aborder avec le notaire')
    doc.setFontSize(15)
    doc.setFont('helvetica', 'bold')
    doc.text('Questions à aborder avec le notaire', margin, y)
    y += 8
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    buildNotaryQuestions(preview).forEach((question) => {
      const lines = doc.splitTextToSize(`• ${question}`, contentWidth)
      lines.forEach((line: string) => {
        checkSpace(6)
        doc.text(line, margin, y)
        y += 5
      })
      y += 1
    })

    // ── Page 3: Patrimoine ──
    y += 10
    checkSpace(20)
    addBookmark('Inventaire du patrimoine')
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Inventaire du patrimoine', margin, y)
    y += 10

    if (preview.patrimoine.assets.length === 0) {
      doc.setFontSize(11)
      doc.setFont('helvetica', 'italic')
      doc.text('Aucun bien enregistré.', margin, y)
      y += 8
    } else {
      // Group by category
      const byCat: Record<string, typeof preview.patrimoine.assets> = {}
      preview.patrimoine.assets.forEach((a) => {
        const cat = a.category
        if (!byCat[cat]) byCat[cat] = []
        byCat[cat].push(a)
      })

      Object.entries(byCat).forEach(([cat, items]) => {
        checkSpace(15)
        doc.setFontSize(13)
        doc.setFont('helvetica', 'bold')
        doc.text(ASSET_CATEGORIES[cat] || cat, margin, y)
        y += 7

        doc.setFontSize(10)
        doc.setFont('helvetica', 'normal')
        items.forEach((asset) => {
          checkSpace(8)
          const label = asset.label.length > 60 ? asset.label.substring(0, 57) + '...' : asset.label
          doc.text(`• ${label}`, margin + 4, y)
          doc.text(fmtEUR(Number(asset.value)), pageWidth - margin, y, { align: 'right' })
          y += 6
          if (asset.notes) {
            doc.setFontSize(9)
            doc.setTextColor(100, 100, 100)
            const noteLines = doc.splitTextToSize(`  ${asset.notes}`, contentWidth - 10)
            noteLines.forEach((line: string) => {
              checkSpace(5)
              doc.text(line, margin + 8, y)
              y += 4.5
            })
            doc.setFontSize(10)
            doc.setTextColor(15, 23, 42)
          }
        })

        const catTotal = items.reduce((s, a) => s + parseFloat(a.value as string), 0)
        checkSpace(8)
        doc.setFont('helvetica', 'bold')
        doc.text(`Sous-total : ${fmtEUR(catTotal)}`, pageWidth - margin, y, { align: 'right' })
        y += 10
        doc.setFont('helvetica', 'normal')
      })

      checkSpace(10)
      doc.setFontSize(12)
      doc.setFont('helvetica', 'bold')
      doc.text(`TOTAL PATRIMOINE : ${fmtEUR(preview.patrimoine.total)}`, pageWidth - margin, y, { align: 'right' })
      y += 12
    }

    // ── Situation familiale ──
    if (preview.familyMembers?.length) {
      addPage()
      addBookmark('Situation familiale déclarée')
      doc.setTextColor(15, 23, 42)
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Situation familiale déclarée', margin, y)
      y += 10
      doc.setFontSize(10)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(110, 110, 110)
      doc.text('Informations saisies dans l’espace familial; à vérifier avec les actes d’état civil.', margin, y)
      y += 9
      doc.setTextColor(15, 23, 42)
      doc.setFont('helvetica', 'normal')
      const referencePersonLines = doc.splitTextToSize(`Liens de parenté déclarés par rapport à ${preview.family.referencePersonName}.`, contentWidth)
      checkSpace(referencePersonLines.length * 5 + 2)
      doc.text(referencePersonLines, margin, y)
      y += referencePersonLines.length * 5 + 3
      if (preview.family.referencePersonNeedsReview) {
        doc.setFont('helvetica', 'bold')
        const reviewLines = doc.splitTextToSize('À relire : la personne de référence ou l’historique de l’arbre a changé. Vérifiez le nom et les liens de parenté avec les actes d’état civil.', contentWidth)
        checkSpace(reviewLines.length * 5 + 2)
        doc.text(reviewLines, margin, y)
        y += reviewLines.length * 5 + 3
      }
      doc.setTextColor(15, 23, 42)
      for (const member of preview.familyMembers) {
        checkSpace(8)
        const birthYear = member.birthYear ? ` — né(e) en ${member.birthYear}` : ''
        doc.setFont('helvetica', 'normal')
        doc.text(`• ${member.name} — ${member.relationship}${birthYear}`, margin + 2, y)
        y += 7
      }
    }

    // ── Simulation fiscale ──
    if (preview.patrimoine.total > 0 && preview.familyMembers && preview.familyMembers.length > 0 && !preview.family.referencePersonNeedsReview) {
      addPage()
      addBookmark('Simulation fiscale indicative')
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Simulation fiscale indicative', margin, y)
      y += 10

      doc.setFontSize(9)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(120, 120, 120)
      const taxDisclaimers = [
        'Estimation brute simplifiée, non validée par un professionnel du droit fiscal. Ne constitue pas un conseil fiscal.',
        `Barème vérifié le ${TAX_RULES_VERIFIED_AT} selon les informations publiées par impots.gouv.fr. Les références et règles applicables restent à confirmer pour votre situation.`,
        `Date de référence du décès : ${parsedDateReference?.toLocaleDateString('fr-FR') ?? 'invalide'}. Rappel fiscal sur les 15 ans précédant cette date.`,
        'Rappel des donations ordinaires déclarées pour chaque bénéficiaire retenu dans le scénario. Les montants, régimes et droits payés sont déclaratifs.',
        'Les régimes 790 G et 790 A bis sont listés séparément et restent hors du rappel ordinaire. Une ligne 790 A bis datée hors période (15 février 2025–31 décembre 2026) doit être vérifiée.',
        'Les autres bénéficiaires sont sélectionnés manuellement. Leur présence dans l’arbre familial ne prouve pas qu’ils héritent; le scénario ne détermine pas les parts civiles.',
        ...(unclassifiedMembers.length > 0 ? [`Liens non classés et donc exclus du chiffrage : ${unclassifiedMembers.map(member => `${member.name} (${member.relationship})`).join(', ')}.`] : []),
        'Les cas de représentation, les dispositions testamentaires et la liquidation du régime matrimonial ne sont pas modélisés. Les parts des autres bénéficiaires reposent sur une répartition hypothétique simplifiée.',
        'L’exonération d’un frère ou d’une sœur n’est appliquée que si les trois conditions sont déclarées remplies; un statut incertain empêche le chiffrage.',
        'L’éligibilité à l’abattement handicap repose sur votre déclaration; aucun justificatif n’est vérifié.',
      ]
      for (const disclaimer of taxDisclaimers) {
        const lines = doc.splitTextToSize(disclaimer, contentWidth)
        lines.forEach((line: string) => {
          doc.text(line, margin, y)
          y += 5
        })
        y += 3
      }
      doc.setTextColor(15, 23, 42)

      // Use shared tax engine
      const members = preview.familyMembers
      const enfants = dossierChildren
      const input = buildDossierSuccessionInput({
        montant: preview.patrimoine.total,
        dateReference,
        members,
        childHistories,
        childDisability,
        includedOtherHeirs,
        otherHeirHistories,
        otherHeirDisability,
        otherHeirExemption,
      })

      const result = computeSuccession(input)

      // Patrimoine summary
      doc.setFontSize(11)
      doc.setFont('helvetica', 'normal')
      doc.text(`Patrimoine net taxable : ${fmtEUR(preview.patrimoine.total)}`, margin, y)
      y += 6
      if (preview.patrimoine.totalPassif > 0) {
        doc.text(`  Actif brut : ${fmtEUR(preview.patrimoine.totalActif)}  |  Passif : −${fmtEUR(preview.patrimoine.totalPassif)}`, margin, y)
        y += 6
      }
      y += 4

      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('Scénario succession', margin, y)
      y += 8

      const historyEntries = [
        ...enfants.map((child, childIndex) => ({ name: child.name, relationship: 'Enfant', history: childHistories[childIndex] ?? [] })),
        ...selectedOtherHeirs.map(member => ({
          name: member.name,
          relationship: member.relationship,
          history: otherHeirHistories[member.id] ?? [],
        })),
      ]
      if (historyEntries.length > 0) {
        checkSpace(15)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        doc.text('Donations antérieures déclarées par bénéficiaire', margin + 4, y)
        y += 7
        doc.setFontSize(9)
        doc.setFont('helvetica', 'normal')
        historyEntries.forEach(({ name, relationship, history }) => {
          checkSpace(9 + history.length * 5)
          doc.setFont('helvetica', 'bold')
          doc.text(`${name} — ${relationship} :`, margin + 4, y)
          y += 5
          doc.setFont('helvetica', 'normal')
          if (history.length === 0) {
            doc.text('Aucun don antérieur saisi.', margin + 8, y)
            y += 5
          } else {
            history.forEach(donation => {
              const regimeLabel = donation.regime === 'ordinaire'
                ? 'ordinaire'
                : donation.regime === '790G'
                  ? '790 G (séparé)'
                  : donation.regime === '790Abis'
                    ? donation.date < '2025-02-15' || donation.date > '2026-12-31'
                      ? '790 A bis déclaré — date hors période, régime à vérifier'
                      : '790 A bis (séparé)'
                    : 'inconnu'
              const rightsLabel = donation.droitsPayes === null ? 'non renseignés' : fmtEUR(donation.droitsPayes)
              const line = `${donation.date || 'date manquante'} — ${regimeLabel} — ${fmtEUR(donation.montant)} — droits payés saisis : ${rightsLabel}`
              const lines = doc.splitTextToSize(line, contentWidth - 12)
              lines.forEach((textLine: string) => {
                checkSpace(5)
                doc.text(textLine, margin + 8, y)
                y += 5
              })
            })
          }
        })
        y += 2
      }

      if (result.unsupportedReason) {
        doc.setFontSize(10)
        doc.setFont('helvetica', 'normal')
        const warning = doc.splitTextToSize(
          `Aucune estimation chiffrée : ${result.unsupportedReason} Une vérification notariale est nécessaire pour établir la part de chaque héritier.`,
          contentWidth - 8,
        )
        warning.forEach((line: string) => {
          checkSpace(6)
          doc.text(line, margin + 4, y)
          y += 5.5
        })
        y += 4
      }

      let childResultIndex = 0
      let otherHeirResultIndex = 0
      for (const heir of result.heirs) {
        if (heir.type === 'conjoint') {
          doc.setFontSize(10)
          doc.setFont('helvetica', 'normal')
          doc.text('• Conjoint survivant : exonéré de droits de succession (art. 796-0 bis CGI)', margin + 4, y)
          y += 7
        } else {
          const memberName = heir.type === 'enfant'
            ? enfants[childResultIndex++]?.name
            : selectedOtherHeirs[otherHeirResultIndex++]?.name
          const resultLabel = memberName ? `${memberName} (${heir.label})` : heir.label
          doc.setFontSize(10)
          doc.setFont('helvetica', 'bold')
          doc.text(`• ${resultLabel} — part estimée : ${fmtEUR(heir.partBrute / Math.max(heir.count, 1))}`, margin + 4, y)
          y += 6
          doc.setFont('helvetica', 'normal')
          doc.text(`  Abattement personnel : ${fmtEUR(heir.abattement)}`, margin + 4, y)
          y += 6
          if ((heir.abattementHandicap ?? 0) > 0) {
            doc.text(`  Abattement handicap (art. 779 II CGI) : ${fmtEUR(heir.abattementHandicap ?? 0)}`, margin + 4, y)
            y += 6
          }
          doc.text(`  Assiette taxable : ${fmtEUR(heir.assietteTaxable)}`, margin + 4, y)
          y += 6
          doc.text(`  Droits estimés : ${fmtEUR(heir.droits)}`, margin + 4, y)
          y += 8
          doc.setFont('helvetica', 'bold')
          if (heir.exonereFrereSoeur) {
            doc.text('  Exonération totale déclarée (frère ou sœur; conditions à justifier)', margin + 4, y)
          } else {
            doc.text(`  Droits totaux estimés pour ce groupe : ${fmtEUR(heir.droitsTotal)}`, margin + 4, y)
          }
          y += 6
          doc.setFont('helvetica', 'normal')
          doc.text(`  Taux effectif : ${heir.tauxEffectif.toFixed(1).replace('.', ',')}%`, margin + 4, y)
          y += 10
        }
      }

      if (!result.unsupportedReason && result.heirs.length > 0) {
        checkSpace(10)
        doc.setFont('helvetica', 'bold')
        doc.text(`Total estimé des droits de succession : ${fmtEUR(result.totalDroits)}`, margin + 4, y)
        y += 9
        doc.setFont('helvetica', 'normal')
      }

      y += 5
      checkSpace(18)
      doc.setFontSize(13)
      doc.setFont('helvetica', 'bold')
      doc.text('Points à confirmer avec le notaire', margin, y)
      y += 8

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      const reviewPoints = [
        'La dévolution civile et les parts de chacun, au regard de la famille, du testament et du régime matrimonial.',
        'Les donations antérieures, leurs bénéficiaires, leurs dates et leur traitement dans la succession.',
        'Les contrats d’assurance-vie et les actifs professionnels, qui ne sont pas traités séparément dans cette estimation.',
        'Les évaluations du patrimoine et les dettes à retenir dans l’inventaire.',
      ]
      reviewPoints.forEach(point => {
        const lines = doc.splitTextToSize(`• ${point}`, contentWidth - 8)
        checkSpace(lines.length * 5 + 2)
        lines.forEach((line: string) => {
          doc.text(line, margin + 4, y)
          y += 5
        })
        y += 2
      })
    }

    if (savedScenarios.length > 0) {
      addPage()
      addBookmark('Scénarios enregistrés dans l’espace familial')
      doc.setTextColor(15, 23, 42)
      doc.setFontSize(18)
      doc.setFont('helvetica', 'bold')
      doc.text('Scénarios enregistrés dans l’espace familial', margin, y)
      y += 9
      doc.setFontSize(9)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(110, 110, 110)
      const savedScenarioNote = 'Instantanés historiques partagés, reproduits tels qu’enregistrés et non recalculés. Leur patrimoine, leur composition familiale ou leur barème peuvent différer de la simulation indicative actuelle.'
      doc.splitTextToSize(savedScenarioNote, contentWidth).forEach((line: string) => {
        checkSpace(6)
        doc.text(line, margin, y)
        y += 5
      })
      y += 4
      doc.setTextColor(15, 23, 42)

      const includedScenarios = savedScenarios.slice(0, 5)
      if (savedScenarios.length > includedScenarios.length) {
        doc.setFontSize(9)
        doc.setFont('helvetica', 'normal')
        doc.text(`Les ${includedScenarios.length} plus récents sont inclus (${savedScenarios.length} au total dans l’application).`, margin, y)
        y += 7
      }

      includedScenarios.forEach(scenario => {
        checkSpace(26)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        const headingLines = doc.splitTextToSize(scenario.name, contentWidth)
        headingLines.forEach((line: string) => {
          checkSpace(6)
          doc.text(line, margin, y)
          y += 5
        })

        doc.setFontSize(9)
        doc.setFont('helvetica', 'normal')
        const scenarioLines = [
          `Enregistré le ${new Date(scenario.createdAt).toLocaleString('fr-FR')} par ${scenario.createdByName ?? 'créateur non disponible'}.`,
          `Date de référence : ${formatFrenchDateOnly(scenario.snapshot.dateReference)} · Barème vérifié le ${scenario.snapshot.taxRulesVerifiedAt ?? 'date non conservée'}.`,
          `Personne de référence de l’arbre : ${scenario.snapshot.referencePersonName ?? 'non conservée dans cet instantané'}.`,
          ...(scenario.snapshot.referencePersonNeedsReview || !scenario.snapshot.referencePersonName || scenario.snapshot.referencePersonName !== preview.family.referencePersonName
            ? ['À vérifier : la personne de référence de cet instantané n’est pas confirmée comme identique à celle de l’espace actuel.']
            : []),
          `Patrimoine net enregistré : ${fmtEUR(scenario.snapshot.patrimoineNet)} · Droits estimés enregistrés : ${fmtEUR(scenario.snapshot.result.totalDroits)}.`,
          `Bénéficiaires déclarés : ${scenario.snapshot.beneficiaries.map(member => `${member.name} (${member.relationship})`).join(', ') || 'aucun'}.`,
          ...scenario.snapshot.result.heirs.map(heir => `${heir.label} : part indicative ${fmtEUR(heir.partBrute)} · droits ${fmtEUR(heir.droitsTotal)}.`),
        ]
        scenarioLines.forEach(line => {
          const wrappedLines = doc.splitTextToSize(line, contentWidth - 4)
          checkSpace(wrappedLines.length * 5 + 1)
          wrappedLines.forEach((wrappedLine: string) => {
            doc.text(wrappedLine, margin + 2, y)
            y += 5
          })
        })
        y += 4
      })
    }

    // ── Canvas answers ──
    checkSpace(30)
    addBookmark('Canvas familial')
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Canvas familial', margin, y)
    y += 10
    doc.setFontSize(9)
    doc.setFont('helvetica', 'italic')
    doc.setTextColor(110, 110, 110)
    doc.text('Les statuts de discussion sont déclaratifs; ils ne vérifient pas l’avis de chaque proche.', margin, y)
    y += 8
    doc.setTextColor(15, 23, 42)

    if (preview.canvas.length === 0) {
      doc.setFontSize(11)
      doc.setFont('helvetica', 'italic')
      doc.text('Aucune réponse enregistrée.', margin, y)
      y += 8
    } else {
      preview.canvas.forEach((ca) => {
        const qKey = `${ca.sectionId}-${ca.questionId}`
        const question = CANVAS_QUESTIONS[qKey] || qKey
        checkSpace(18)

        doc.setFontSize(10)
        doc.setFont('helvetica', 'bold')
        doc.text(question, margin, y)
        y += 5.5

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        const lines = doc.splitTextToSize(ca.answer, contentWidth)
        lines.forEach((line: string) => {
          checkSpace(5)
          doc.text(line, margin + 4, y)
          y += 5
        })
        checkSpace(6)
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(8)
        doc.setTextColor(110, 110, 110)
        const answerDate = new Date(ca.updatedAt).toLocaleDateString('fr-FR')
        doc.text(`Réponse partagée mise à jour le ${answerDate}${ca.answerActorName ? ` · saisie par ${ca.answerActorName}` : ''}`, margin + 4, y)
        y += 5
        doc.setTextColor(15, 23, 42)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        if (ca.agreementStatus === 'needs_discussion' || ca.agreementStatus === 'agreed') {
          checkSpace(7)
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(9)
          doc.setTextColor(ca.agreementStatus === 'needs_discussion' ? 146 : 21, ca.agreementStatus === 'needs_discussion' ? 64 : 94, ca.agreementStatus === 'needs_discussion' ? 14 : 61)
          const marker = ca.agreementStatus === 'needs_discussion'
            ? 'À discuter ensemble'
            : `Accord signalé${ca.agreementActorName ? ` par ${ca.agreementActorName}` : ''}`
          doc.text(`Statut : ${marker}`, margin + 4, y)
          y += 5
          doc.setTextColor(15, 23, 42)
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(10)
        }
        y += 3
      })
    }

    if (preview.canvasResponses.length > 0) {
      checkSpace(28)
      doc.setFontSize(15)
      doc.setFont('helvetica', 'bold')
      doc.text('Points de vue personnels', margin, y)
      y += 8
      doc.setFontSize(8)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(110, 110, 110)
      doc.text('Ces réponses sont déclarées par les membres de la famille; elles ne constituent ni un accord vérifié ni des faits contrôlés.', margin, y)
      y += 7
      doc.setTextColor(15, 23, 42)
      preview.canvasResponses.forEach((response) => {
        const qKey = `${response.sectionId}-${response.questionId}`
        const question = CANVAS_QUESTIONS[qKey] || qKey
        checkSpace(18)
        doc.setFontSize(9)
        doc.setFont('helvetica', 'bold')
        doc.text(question, margin, y)
        y += 5
        doc.setFont('helvetica', 'normal')
        const lines = doc.splitTextToSize(`${response.respondentName} : ${response.answer}`, contentWidth)
        lines.forEach((line: string) => {
          checkSpace(5)
          doc.text(line, margin + 4, y)
          y += 5
        })
        doc.setFontSize(8)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(110, 110, 110)
        doc.text(`Mis à jour le ${new Date(response.updatedAt).toLocaleDateString('fr-FR')}`, margin + 4, y)
        y += 6
        doc.setTextColor(15, 23, 42)
      })
    }

    // ── Checklist ──
    checkSpace(30)
    addBookmark('Checklist de préparation')
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Checklist de préparation', margin, y)
    y += 10

    preview.checklist.items.forEach((item) => {
      checkSpace(8)
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      const check = item.isCompleted ? '☑' : '☐'
      const text = `${check} ${item.title}`
      doc.text(text, margin, y)
      y += 6
    })

    // ── Documents status ──
    y += 8
    checkSpace(30)
    addBookmark('État des documents')
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('État des documents', margin, y)
    y += 10

    if (preview.documents.items.length === 0) {
      doc.setFontSize(11)
      doc.setFont('helvetica', 'italic')
      doc.text('Aucun document suivi.', margin, y)
    } else {
      const statusLabels: Record<string, string> = {
        obtenu: '✓ Obtenu',
        en_cours: '⟳ En cours',
        a_fournir: '✗ À fournir',
        non_concerne: '— Non concerné',
      }
      preview.documents.items.forEach((docItem) => {
        checkSpace(7)
        doc.setFontSize(10)
        doc.setFont('helvetica', 'normal')
        const status = statusLabels[docItem.status] || docItem.status
        doc.text(`${status} — ${docItem.name}`, margin, y)
        y += 6
      })
    }

    // Keep printed or separated content pages identifiable. The cover has its own footer.
    const totalPages = doc.getNumberOfPages()
    for (let page = 2; page <= totalPages; page += 1) {
      doc.setPage(page)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(120, 120, 120)
      doc.text('Lègue Facile — Dossier de préparation patrimoniale', margin, 287)
      doc.text(`Page ${page} / ${totalPages}`, pageWidth - margin, 287, { align: 'right' })
    }

    // Download
    doc.save(`Dossier_LegueFacile_${preview.family.name.replace(/\s+/g, '_')}.pdf`)
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 mb-1">
            Dossier Notaire
          </h1>
          <p className="text-navy-500 text-sm">
            Préparez une synthèse à relire avec votre notaire, avec les informations disponibles et les points qui restent à vérifier.
          </p>
        </div>
      </div>

      {/* Action card */}
      {preview && <div className="mb-6 rounded-2xl border border-gold-200/70 bg-gold-50/50 p-5">
        <label htmlFor="dossier-date-reference" className="block text-sm font-medium text-navy-800">Date de référence du décès</label>
        <input id="dossier-date-reference" type="date" max={localDateInputValue()} value={dateReference} onChange={event => setDateReference(event.target.value)} className="mt-2 min-h-11 rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm" />
        <p className="mt-2 text-xs text-navy-500">Cette date détermine quelles donations sont dans la période de rappel fiscal de 15 ans.</p>
      </div>}
      {preview && (
        <section className="mb-6 rounded-2xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm" aria-labelledby="dossier-readiness-heading">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="dossier-readiness-heading" className="font-semibold text-navy-900">Avant de générer le dossier</h2>
              <p className="mt-1 text-sm leading-relaxed text-navy-500">Vérifiez les informations suivies dans votre espace et complétez-les si besoin.</p>
            </div>
            <p className="text-xs text-navy-500">Ces repères ne valident pas la situation juridique.</p>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            <li className="rounded-xl border border-navy-900/10 bg-navy-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-navy-500">Famille</p>
              <p className="mt-1 font-semibold text-navy-900">{preview.familyMembers.length} personne{preview.familyMembers.length === 1 ? '' : 's'} déclarée{preview.familyMembers.length === 1 ? '' : 's'}</p>
              <Link to="/arbre-familial" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-700 underline underline-offset-2 hover:text-navy-950">Vérifier l’arbre familial</Link>
            </li>
            <li className="rounded-xl border border-navy-900/10 bg-navy-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-navy-500">Patrimoine</p>
              <p className="mt-1 font-semibold text-navy-900">{preview.patrimoine.assets.length} élément{preview.patrimoine.assets.length === 1 ? '' : 's'} · {fmtEUR(preview.patrimoine.total)} net déclaré</p>
              <Link to="/patrimoine" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-700 underline underline-offset-2 hover:text-navy-950">Vérifier l’inventaire</Link>
            </li>
            <li className="rounded-xl border border-navy-900/10 bg-navy-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-navy-500">Documents</p>
              <p className="mt-1 font-semibold text-navy-900">{preview.documents.total > 0 ? `${preview.documents.obtained} obtenu${preview.documents.obtained === 1 ? '' : 's'} · ${documentsNotApplicable} non concerné${documentsNotApplicable === 1 ? '' : 's'} sur ${preview.documents.total}` : 'Aucune pièce suivie'}</p>
              <Link to="/documents" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-700 underline underline-offset-2 hover:text-navy-950">Voir les pièces à rassembler</Link>
            </li>
            <li className="rounded-xl border border-navy-900/10 bg-navy-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-navy-500">Checklist</p>
              <p className="mt-1 font-semibold text-navy-900">{preview.checklist.total > 0 ? `${preview.checklist.completed} sur ${preview.checklist.total} étape${preview.checklist.total === 1 ? '' : 's'} cochée${preview.checklist.completed === 1 ? '' : 's'}` : 'Aucune étape suivie'}</p>
              <Link to="/checklist" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-700 underline underline-offset-2 hover:text-navy-950">Revoir la checklist</Link>
            </li>
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-navy-500">Vous pouvez télécharger le dossier même si des éléments restent à réunir. Le PDF les signale comme points à vérifier avec votre notaire.</p>
        </section>
      )}
      {preview && (
        <section className="mb-6 rounded-2xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm" aria-labelledby="canvas-review-heading">
          <h2 id="canvas-review-heading" className="font-semibold text-navy-800">État des discussions familiales</h2>
          <p className="mt-1 text-sm leading-relaxed text-navy-500">
            {canvasDiscussions.length > 0
              ? `${canvasDiscussions.length} point${canvasDiscussions.length === 1 ? '' : 's'} marqué${canvasDiscussions.length === 1 ? '' : 's'} « à discuter » · ${canvasAgreements} accord${canvasAgreements === 1 ? '' : 's'} familial${canvasAgreements === 1 ? '' : 'aux'} signalé${canvasAgreements === 1 ? '' : 's'}${differingCanvasQuestionCount > 0 ? ` · ${differingCanvasQuestionCount} question${differingCanvasQuestionCount === 1 ? '' : 's'} avec des points de vue différents` : ''}.`
              : `Aucun statut « à discuter » signalé · ${canvasAgreements} accord${canvasAgreements === 1 ? '' : 's'} familial${canvasAgreements === 1 ? '' : 'aux'} signalé${canvasAgreements === 1 ? '' : 's'}${differingCanvasQuestionCount > 0 ? ` · ${differingCanvasQuestionCount} question${differingCanvasQuestionCount === 1 ? '' : 's'} avec des points de vue différents` : ''}.`}
          </p>
          {canvasDiscussions.length > 0 && (
            <ul className="mt-3 space-y-2">
              {canvasDiscussions.map((answer) => {
                const question = CANVAS_QUESTIONS[`${answer.sectionId}-${answer.questionId}`] || answer.questionId
                return (
                  <li key={answer.id} className="rounded-lg border border-amber-100 bg-amber-50/70 px-3 py-2 text-sm text-amber-950">
                    <span className="font-medium">À discuter :</span> {question}
                  </li>
                )
              })}
            </ul>
          )}
          {preview.canvasResponses.length > 0 && (
            <div className="mt-4 border-t border-navy-900/10 pt-4">
              <h3 className="text-sm font-semibold text-navy-800">Points de vue saisis séparément</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy-500">Ces réponses sont déclarées par les membres. Elles ne vérifient pas un accord ni des faits.</p>
              <ul className="mt-3 space-y-2">
                {preview.canvasResponses.map((response) => (
                  <li key={response.id} className="rounded-lg border border-gold-100 bg-gold-50/40 px-3 py-2 text-sm text-navy-700">
                    <span className="font-medium">{CANVAS_QUESTIONS[`${response.sectionId}-${response.questionId}`] || response.questionId}</span>
                    <span className="mt-1 block text-xs text-navy-500">{response.respondentName} · {new Date(response.updatedAt).toLocaleDateString('fr-FR')}</span>
                    <span className="mt-1 block whitespace-pre-wrap">{response.answer}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-navy-500">Ces statuts sont déclaratifs et ne vérifient pas l’avis de chaque proche.</p>
          <Link to="/canvas-familial" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-700 underline underline-offset-2 hover:text-navy-950">Revoir les réponses du Canvas familial</Link>
        </section>
      )}
      {preview && (
        <section className="mb-6 rounded-2xl border border-gold-200 bg-gold-50/50 p-5 shadow-sm" aria-labelledby="notary-questions-heading">
          <h2 id="notary-questions-heading" tabIndex={-1} className="scroll-mt-24 font-semibold text-navy-800">Questions à aborder avec le notaire</h2>
          <p className="mt-1 text-sm leading-relaxed text-navy-500">Préparées à partir des informations de cet espace. Ce sont des points de discussion, pas des conclusions juridiques.</p>
          <ul className="mt-3 space-y-2">
            {notaryQuestions.map((question) => (
              <li key={question} className="rounded-lg border border-gold-100 bg-paper-50 px-3 py-2 text-sm text-navy-700">{question}</li>
            ))}
          </ul>
        </section>
      )}
      {preview && (
        <section id="prior-donations" tabIndex={-1} className="mb-6 scroll-mt-24 rounded-2xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm" aria-labelledby="prior-donations-heading">
          <h2 id="prior-donations-heading" className="font-semibold text-navy-800">Donations antérieures</h2>
          <p className="mt-1 text-sm leading-relaxed text-navy-500">Renseignez les dons par bénéficiaire dans les sections ci-dessous. Les dates, montants, régimes et droits payés sont déclaratifs.</p>
          {dossierChildren.length === 0 && dossierOtherHeirs.length === 0 && (
            <p className="mt-3 rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-600">Aucun bénéficiaire classé n’est enregistré dans l’arbre familial. Vérifiez la structure familiale avant d’ajouter ces historiques.</p>
          )}
        </section>
      )}
      {preview && dossierChildren.length > 0 && (
          <div className="bg-paper-50 rounded-2xl border border-navy-900/10 shadow-sm p-5 mb-6">
            <div className="block text-sm font-medium text-navy-800 mb-2">Enfants remplissant les conditions de l’abattement handicap</div>
            <div className="space-y-2">
              {dossierChildren.map((child, childIndex) => (
                <label key={`${child.name}-${childIndex}`} className="flex min-h-11 items-center gap-2 text-sm text-navy-700">
                  <input
                    type="checkbox"
                    checked={childDisability[childIndex] ?? false}
                    onChange={event => setEnfantsHandicapes(current => ({ ...current, [child.id]: event.target.checked }))}
                    className="h-4 w-4 accent-navy-700"
                  />
                  {child.name}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-navy-500">
              Déclarez le nombre d’enfants concernés. L’abattement de l’article 779 II CGI suppose une incapacité à travailler dans des conditions normales; les justificatifs ne sont pas vérifiés.
            </p>
            <div className="mt-5 border-t border-navy-900/10 pt-4">
              <h2 className="text-sm font-semibold text-navy-800">Donations antérieures de chaque enfant</h2>
              <p className="mt-1 text-xs leading-relaxed text-navy-500">Saisissez les donations faites par le défunt à chaque enfant. Les historiques peuvent différer d’un enfant à l’autre. Regroupez ici les dons du même donateur; dates, valeurs et droits payés sont déclaratifs. Si un don comportait une part 790 G ou 790 A bis et un reliquat ordinaire, créez une ligne distincte pour chaque part.</p>
              <div className="mt-3 space-y-4">
                {dossierChildren.map((child, childIndex) => (
                  <PriorDonationHistoryEditor
                    key={child.id}
                    title={`${child.name}${childDisability[childIndex] ? ' — abattement handicap déclaré' : ''}`}
                    history={childHistories[childIndex] ?? []}
                    onChange={update => updateChildHistory(child.id, update)}
                  />
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-navy-500">Les dons ordinaires de plus de 15 ans ne sont pas rappelés. Les lignes 790 G et 790 A bis sont conservées dans le dossier, mais exclues du rappel ordinaire. Les lignes incomplètes ou de régime inconnu bloquent le téléchargement afin d’éviter un montant trompeur.</p>
            </div>
          </div>
      )}
      {preview && dossierOtherHeirs.length > 0 && (
        <section className="mb-6 rounded-2xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-navy-800">Autres bénéficiaires du scénario hypothétique</h2>
          <p className="mt-1 text-xs leading-relaxed text-navy-500">
            L’arbre familial ne détermine pas qui hérite. Cochez uniquement les personnes que vous souhaitez inclure dans ce scénario préparatoire. Les parts des autres bénéficiaires restent simplifiées et doivent être vérifiées par un notaire.
          </p>
          {unclassifiedMembers.length > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-amber-800">
              Liens non pris en compte dans le chiffrage : {unclassifiedMembers.map(member => `${member.name} (${member.relationship})`).join(', ')}. Le simulateur ne classe pas ces situations.
            </p>
          )}
          <div className="mt-4 space-y-4">
            {dossierOtherHeirs.map(member => {
              const type = dossierHeirType(member.relationship)
              const included = includedOtherHeirs[member.id] ?? false
              return (
                <section key={member.id} className="rounded-xl border border-navy-900/10 p-3">
                  <label className="flex min-h-11 items-start gap-2 py-1.5 text-sm text-navy-700">
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={event => setIncludedOtherHeirs(current => ({ ...current, [member.id]: event.target.checked }))}
                      className="mt-0.5 h-4 w-4 accent-navy-700"
                    />
                    <span><strong>{member.name}</strong> — {member.relationship} ({type ? HEIR_LABELS[type] : 'lien non classé'})</span>
                  </label>
                  {included && (
                    <div className="mt-3 space-y-3 border-t border-navy-900/10 pt-3">
                      {type === 'frere_soeur' && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                          <label className="block text-xs font-medium text-amber-950">
                            Conditions d’exonération du frère ou de la sœur (article 796-0 ter CGI)
                            <select
                              value={otherHeirExemption[member.id] ?? 'incertain'}
                              onChange={event => setOtherHeirExemption(current => ({ ...current, [member.id]: event.target.value as 'oui' | 'non' | 'incertain' }))}
                              className="mt-1.5 min-h-11 w-full rounded-lg border border-amber-300 bg-paper-50 px-3 py-2 text-sm"
                            >
                              <option value="incertain">À vérifier avant calcul</option>
                              <option value="oui">Oui, les trois conditions sont remplies</option>
                              <option value="non">Non, au moins une condition ne l’est pas</option>
                            </select>
                          </label>
                          <p className="mt-2 text-[11px] leading-relaxed text-amber-900">
                            Célibataire, veuf, divorcé ou séparé de corps au décès; plus de 50 ans ou infirme et incapable de subvenir à ses besoins par son travail; domicile constant avec le défunt pendant les cinq années précédant le décès. Le calcul est bloqué si ce statut reste incertain.
                          </p>
                        </div>
                      )}
                      <label className="flex min-h-11 items-start gap-2 py-1.5 text-xs text-navy-700">
                        <input
                          type="checkbox"
                          checked={otherHeirDisability[member.id] ?? false}
                          onChange={event => setOtherHeirDisability(current => ({ ...current, [member.id]: event.target.checked }))}
                          className="mt-0.5 h-4 w-4 accent-navy-700"
                        />
                        Cette personne remplit, selon ma déclaration, les conditions de l’abattement handicap (CGI, art. 779 II).
                      </label>
                      <PriorDonationHistoryEditor
                        title={`Donations antérieures — ${member.name}`}
                        history={otherHeirHistories[member.id] ?? []}
                        onChange={update => updateOtherHeirHistory(member.id, update)}
                      />
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </section>
      )}
      {preview && (
        <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm" aria-labelledby="succession-estimate-heading">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-amber-700" />
            <div className="min-w-0 flex-1">
              <h2 id="succession-estimate-heading" className="font-semibold text-navy-900">Simulation fiscale indicative</h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-950">
                Estimation simplifiée, non validée par un notaire ou un fiscaliste. Les bénéficiaires et leurs parts doivent être confirmés en droit civil avant toute décision.
              </p>
              {preview.patrimoine.total <= 0 ? (
                <p className="mt-3 text-sm text-navy-700">Ajoutez un patrimoine net positif pour préparer une estimation.</p>
              ) : preview.family.referencePersonNeedsReview ? (
                <p className="mt-3 rounded-lg border border-amber-300 bg-paper-50/80 px-3 py-2 text-sm text-amber-950" role="alert">
                  Aucun montant affiché : relisez la personne de référence et les liens de parenté avant d’utiliser l’arbre pour une estimation.{' '}
                  <Link to="/arbre-familial" className="font-semibold underline underline-offset-2">Ouvrir l’arbre familial</Link>
                </p>
              ) : taxInputIssue ? (
                <p className="mt-3 rounded-lg border border-red-200 bg-paper-50/80 px-3 py-2 text-sm text-red-800" role="status">Aucun montant affiché : {taxInputIssue}</p>
              ) : successionEstimate?.unsupportedReason ? (
                <p className="mt-3 rounded-lg border border-amber-300 bg-paper-50/80 px-3 py-2 text-sm text-amber-950" role="status">
                  Aucun montant calculé pour ce scénario : {successionEstimate.unsupportedReason}
                </p>
              ) : successionEstimate && successionEstimate.heirs.length > 0 ? (
                <div className="mt-4 rounded-xl border border-amber-200/80 bg-paper-50 p-4">
                  <p className="text-base font-bold text-navy-900">Droits estimés : {fmtEUR(successionEstimate.totalDroits)}</p>
                  <ul className="mt-3 divide-y divide-navy-100">
                    {successionEstimate.heirs.map((heir, index) => (
                      <li key={`${heir.type}-${index}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm">
                        <span className="text-navy-700">{heir.label}</span>
                        <span className="font-medium text-navy-900">Part indicative {fmtEUR(heir.partBrute)} · droits {fmtEUR(heir.droitsTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] leading-relaxed text-navy-500">
                    Les parts reposent sur des hypothèses simplifiées. Le calcul ne détermine pas la dévolution civile; la part attribuée aux autres bénéficiaires est hypothétique. Testament, régime matrimonial, représentation, assurance-vie et régimes particuliers des actifs professionnels ne sont pas modélisés séparément.
                  </p>
                  {canEditFamily && <div className="mt-4 border-t border-navy-900/10 pt-4">
                    <label htmlFor="saved-scenario-name" className="block text-xs font-medium text-navy-700">Nommer cet instantané</label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        id="saved-scenario-name"
                        type="text"
                        value={scenarioName}
                        onChange={event => setScenarioName(event.target.value)}
                        maxLength={100}
                        placeholder={`Scénario du ${new Date().toLocaleDateString('fr-FR')}`}
                        className="min-h-11 min-w-0 flex-1 rounded-lg border border-navy-200 px-3 py-2 text-sm focus:border-navy-400 focus:ring-2 focus:ring-navy-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => void saveScenario()}
                        disabled={!canSaveScenario || savingScenario || savedScenarios.length >= 20}
                        aria-describedby={savedScenarios.length >= 20 ? 'scenario-cap-message' : undefined}
                        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingScenario ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                        Enregistrer
                      </button>
                    </div>
                    {savedScenarios.length >= 20 && <p id="scenario-cap-message" className="mt-2 text-xs leading-relaxed text-amber-800" role="status">La famille a atteint la limite de 20 scénarios. Supprimez un instantané dans la liste ci-dessous pour en enregistrer un autre.</p>}
                    <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Instantané partagé dans l’espace familial avec les personnes qui y ont accès. Il conserve les hypothèses saisies et le résultat affiché à cette date.</p>
                  </div>}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      )}
      {preview && (
        <section className="mb-6 rounded-2xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm" aria-labelledby="saved-scenarios-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="saved-scenarios-heading" className="font-semibold text-navy-900">Scénarios enregistrés pour la famille</h2>
              <p className="mt-1 text-xs text-navy-500">Chaque instantané garde ses propres hypothèses, bénéficiaires et estimation.</p>
            </div>
            <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-600">{savedScenarios.length} / 20</span>
          </div>

          {scenarioListError && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"><span>{scenarioListError}</span><button type="button" onClick={() => void loadSavedScenarios()} className="min-h-11 rounded-md px-3 font-medium underline">Réessayer</button></div>}
          {scenarioError && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{scenarioError}</p>}
          {scenarioActionMessage && <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status">{scenarioActionMessage}</p>}
          {scenarioRestoredMessage && <p className="mt-3 rounded-lg border border-gold-200 bg-gold-50 px-3 py-2 text-sm text-navy-800" role="status">{scenarioRestoredMessage}</p>}
          {scenariosLoading ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-navy-500"><Loader2 size={15} className="animate-spin" /> Chargement des scénarios…</div>
          ) : scenarioListError ? null : savedScenarios.length === 0 ? (
            <p className="mt-4 rounded-lg bg-navy-50 px-3 py-3 text-sm text-navy-600">Aucun scénario enregistré. Vous pourrez comparer plusieurs répartitions après avoir nommé et enregistré une estimation prise en charge.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {savedScenarios.map(scenario => {
                const sameFamilyComposition = !preview.family.referencePersonNeedsReview
                  && scenario.snapshot.referencePersonNeedsReview !== true
                  && scenario.snapshot.referencePersonName === preview.family.referencePersonName
                  && scenario.snapshot.members.length === preview.familyMembers.length
                  && [...scenario.snapshot.members].sort((a, b) => a.id.localeCompare(b.id)).every((member, index) => {
                    const current = [...preview.familyMembers].sort((a, b) => a.id.localeCompare(b.id))[index]
                    return member.id === current?.id && member.relationship === current?.relationship
                  })
                const sameTaxRuleReview = scenario.snapshot.taxRulesVerifiedAt === TAX_RULES_VERIFIED_AT
                const samePatrimoine = scenario.snapshot.patrimoineNet === preview.patrimoine.total
                const difference = sameFamilyComposition && sameTaxRuleReview && samePatrimoine && successionEstimate && canSaveScenario
                  ? successionEstimate.totalDroits - scenario.snapshot.result.totalDroits
                  : null
                const giftCount = [
                  ...Object.values(scenario.snapshot.childHistoriesByMember),
                  ...Object.values(scenario.snapshot.otherHeirHistoriesByMember),
                ].reduce((count, history) => count + history.length, 0)
                const disabledCount = [
                  ...Object.values(scenario.snapshot.childDisabilityByMember),
                  ...Object.values(scenario.snapshot.otherHeirDisabilityByMember),
                ].filter(Boolean).length
                return (
                  <article key={scenario.id} className="rounded-xl border border-navy-900/10 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-medium text-navy-900">{scenario.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-navy-500">
                          Enregistré le {new Date(scenario.createdAt).toLocaleString('fr-FR')} par {scenario.createdByName ?? 'créateur non disponible'}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-navy-500">
                          Date de référence {formatFrenchDateOnly(scenario.snapshot.dateReference)} · Barème vérifié le {scenario.snapshot.taxRulesVerifiedAt ?? 'date non conservée'}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-navy-500">Personne de référence de l’arbre : {scenario.snapshot.referencePersonName ?? 'non conservée dans cet instantané'}{scenario.snapshot.referencePersonNeedsReview ? ' · liens à relire' : ''}</p>
                      </div>
                      {canEditFamily && <button
                        type="button"
                        onClick={() => setConfirmingScenarioDeleteId(current => current === scenario.id ? null : scenario.id)}
                        disabled={deletingScenarioId !== null}
                        aria-expanded={confirmingScenarioDeleteId === scenario.id}
                        aria-controls={confirmingScenarioDeleteId === scenario.id ? `scenario-delete-confirmation-${scenario.id}` : undefined}
                        aria-label={confirmingScenarioDeleteId === scenario.id ? `Annuler la suppression du scénario ${scenario.name}` : `Supprimer le scénario ${scenario.name}`}
                        className="flex min-h-11 min-w-11 flex-shrink-0 items-center justify-center rounded-lg text-navy-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        {deletingScenarioId === scenario.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                      </button>}
                    </div>
                    {canEditFamily && confirmingScenarioDeleteId === scenario.id && (
                      <div id={`scenario-delete-confirmation-${scenario.id}`} className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3" role="group" aria-label={`Confirmation pour ${scenario.name}`}>
                        <p className="text-sm leading-relaxed text-red-900" role="status">Supprimer « {scenario.name} » de l’espace familial ? Les autres membres ne le verront plus.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" onClick={() => setConfirmingScenarioDeleteId(null)} className="min-h-11 rounded-lg border border-navy-200 bg-paper-50 px-3 text-xs font-medium text-navy-700 hover:bg-navy-50">Annuler</button>
                          <button type="button" onClick={() => void deleteScenario(scenario)} disabled={deletingScenarioId !== null} className="min-h-11 rounded-lg bg-red-700 px-3 text-xs font-semibold text-white hover:bg-red-800 disabled:cursor-wait disabled:opacity-60">{deletingScenarioId === scenario.id ? 'Suppression…' : 'Confirmer la suppression'}</button>
                        </div>
                      </div>
                    )}
                    <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-navy-50 px-3 py-3 text-sm sm:grid-cols-2">
                      <p><span className="text-navy-500">Patrimoine net</span><br /><strong className="text-navy-900">{fmtEUR(scenario.snapshot.patrimoineNet)}</strong></p>
                      <p><span className="text-navy-500">Droits estimés</span><br /><strong className="text-navy-900">{fmtEUR(scenario.snapshot.result.totalDroits)}</strong></p>
                    </div>
                    {difference !== null && (
                      <p className="mt-2 text-xs text-navy-600">
                        Écart avec l’estimation actuelle affichée : {difference === 0 ? '0 €' : `${difference > 0 ? '+' : '−'}${fmtEUR(Math.abs(difference))}`}
                      </p>
                    )}
                    {sameFamilyComposition && !sameTaxRuleReview && <p className="mt-2 text-[11px] leading-relaxed text-amber-800">Comparaison non affichée : la date de vérification du barème diffère ou n’a pas été conservée pour cet instantané. Le résultat enregistré reste consultable avec sa date de création.</p>}
                    {sameFamilyComposition && sameTaxRuleReview && !samePatrimoine && <p className="mt-2 text-[11px] leading-relaxed text-amber-800">Comparaison non affichée : le patrimoine net enregistré ({fmtEUR(scenario.snapshot.patrimoineNet)}) diffère de l’inventaire actuel ({fmtEUR(preview.patrimoine.total)}). Le résultat enregistré reste consultable avec sa date de création.</p>}
                    <button
                      type="button"
                      onClick={() => restoreScenarioSettings(scenario)}
                      disabled={!sameFamilyComposition}
                      className="mt-3 min-h-11 rounded-lg border border-navy-200 px-3 py-2 text-xs font-medium text-navy-700 hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >Reprendre la date et les réglages</button>
                    {!sameFamilyComposition && <p className="mt-2 text-[11px] leading-relaxed text-amber-800">Comparaison et reprise indisponibles : la composition familiale, la personne de référence ou les liens déclarés ont changé.</p>}
                    <details className="mt-3">
                      <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-navy-700">Voir bénéficiaires et hypothèses conservées</summary>
                      <div className="space-y-3 border-t border-navy-900/10 pt-3 text-xs">
                        <div>
                          <p className="font-medium text-navy-700">Bénéficiaires inclus</p>
                          <ul className="mt-1 list-inside list-disc text-navy-600">
                            {scenario.snapshot.beneficiaries.map(member => <li key={member.id}>{member.name} — {member.relationship}</li>)}
                          </ul>
                        </div>
                        <p className="text-navy-600">Hypothèses : conjoint en pleine propriété, âge retenu 65 ans, enfants présumés non communs.</p>
                        <p className="text-navy-600">{giftCount} donation{giftCount === 1 ? '' : 's'} antérieure{giftCount === 1 ? '' : 's'} déclarée{giftCount === 1 ? '' : 's'} · {disabledCount} abattement{disabledCount === 1 ? '' : 's'} handicap déclaré{disabledCount === 1 ? '' : 's'}.</p>
                        <div>
                          <p className="font-medium text-navy-700">Résultats enregistrés</p>
                          <ul className="mt-1 space-y-1 text-navy-600">
                            {scenario.snapshot.result.heirs.map((heir, index) => (
                              <li key={`${heir.type}-${index}`} className="flex flex-wrap justify-between gap-2">
                                <span>{heir.label} · part indicative {fmtEUR(heir.partBrute)}</span>
                                <span>Droits {fmtEUR(heir.droitsTotal)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <p className="text-[11px] leading-relaxed text-navy-500">Instantané indicatif, non validé par un professionnel. Il ne se met pas à jour si les données familiales changent.</p>
                      </div>
                    </details>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
      <div className="bg-paper-50 rounded-2xl border border-navy-900/10 shadow-sm p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-navy-100 flex items-center justify-center flex-shrink-0">
            <FileText size={24} className="text-navy-600" />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold text-navy-800 mb-1">Générer votre dossier PDF</h2>
            <p className="text-sm text-navy-500 mb-4">
              Le dossier comprend l’inventaire du patrimoine, la synthèse familiale, les questions à aborder, la checklist et l’état des documents. Il ajoute jusqu’à cinq scénarios de succession enregistrés, conservés tels qu’ils ont été calculés et non recalculés.
            </p>
            {preview && <p className="mb-3 text-xs text-navy-500">Aperçu chargé le {new Date(preview.generatedAt).toLocaleString('fr-FR')}. Actualisez-le après toute modification du patrimoine, de la famille, du Canvas, de la checklist ou des documents.</p>}
            {preview?.family.referencePersonNeedsReview && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="alert">La personne de référence de l’arbre et les liens associés restent à vérifier. Le PDF inclura ce point comme élément à revoir avec le notaire.</p>}
            <div className="flex flex-wrap gap-3">
              {!preview ? (
                <button
                  onClick={loadPreview}
                  disabled={loading}
                  className="flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-medium bg-navy-800 text-white rounded-lg hover:bg-navy-700 disabled:opacity-50 transition-colors"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : <Eye size={16} />}
                  {loading ? 'Chargement...' : 'Aperçu du dossier'}
                </button>
              ) : (
                <>
                  <button
                    onClick={() => void generatePDF()}
                    disabled={generatingPdf || scenariosLoading || hasIncompleteHistory || hasInvalidDateReference || hasHistoryAfterReference}
                    className="flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-medium bg-navy-800 text-white rounded-lg hover:bg-navy-700 transition-colors"
                  >
                    {generatingPdf || scenariosLoading ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                    {generatingPdf ? 'Préparation du PDF…' : scenariosLoading ? 'Chargement des scénarios…' : 'Télécharger le PDF'}
                  </button>
                  {shareLink ? (
                    <button
                      onClick={() => navigator.clipboard.writeText(shareLink.url)}
                      className="flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-medium bg-gold-400 text-navy-950 rounded-lg hover:bg-gold-300 transition-colors"
                    >
                      <LinkIcon size={16} className="mr-1" />
                      Lien copié
                    </button>
                  ) : (
                    <button
                      onClick={createShareLink}
                      disabled={creatingShare}
                      className="flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-medium bg-navy-800 text-white rounded-lg hover:bg-navy-700 disabled:opacity-50 transition-colors"
                    >
                      {creatingShare ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
                      {creatingShare ? 'Création…' : 'Partager avec notaire'}
                    </button>
                  )}
                  <button
                    onClick={loadPreview}
                    disabled={loading}
                    className="flex min-h-11 items-center gap-2 px-4 py-2.5 text-sm text-navy-600 border border-navy-200 rounded-lg hover:bg-navy-50 disabled:opacity-50"
                  >
                    {loading ? <Loader2 size={14} className="animate-spin" /> : null}
                    Actualiser
                  </button>
                </>
              )}
            </div>
            {hasInvalidDateReference && <p role="alert" className="mt-3 text-xs text-red-700">Choisissez une date de référence valide qui ne soit pas dans le futur.</p>}
            {hasHistoryAfterReference && <p role="alert" className="mt-3 text-xs text-red-700">Les dates de donation doivent précéder la date de référence du décès.</p>}
            {hasIncompleteHistory && <p role="alert" className="mt-3 text-xs text-red-700">Complétez les dates, montants, régime et droits payés des donations ordinaires, ou supprimez les lignes incomplètes. Le régime « inconnu » doit être clarifié avant le calcul.</p>}
            {scenarioListError && <p role="status" className="mt-3 text-xs text-amber-800">Le PDF peut être téléchargé, mais les scénarios enregistrés n’y figureront pas tant que leur liste ne sera pas disponible.</p>}
            {pdfError && <p role="alert" className="mt-3 text-xs text-red-700">{pdfError}</p>}

            {shareLink && (
              <div className="mt-4 rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
                <h3 className="font-serif text-lg font-semibold text-navy-950 mb-3">Lien de partage notaire</h3>
                <p className="text-sm text-navy-600 mb-3">
                  Partagez ce lien en lecture seule avec votre notaire. Il pourra consulter le dossier sans créer de compte.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={shareLink.url}
                    readOnly
                    className="flex-1 rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
                  />
                  <button
                    onClick={() => navigator.clipboard.writeText(shareLink.url)}
                    className="lf-btn lf-btn-ink min-h-10 px-4 text-sm"
                  >
                    Copier
                  </button>
                </div>
                <button
                  onClick={() => setShareLink(null)}
                  className="mt-3 lf-btn lf-btn-outline-ink min-h-9 px-3 text-xs"
                >
                Fermer
                </button>
              </div>
            )}
            {shareError && (
              <p role="alert" className="mt-3 text-xs text-red-700">{shareError}</p>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          {error}
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-4">
              <div className="text-xs text-navy-500 mb-1">Patrimoine total</div>
              <div className="text-xl font-bold text-navy-800">{fmtEUR(preview.patrimoine.total)}</div>
            </div>
            <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-4">
              <div className="text-xs text-navy-500 mb-1">Biens</div>
              <div className="text-xl font-bold text-navy-800">{preview.patrimoine.assets.length}</div>
            </div>
            <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-4">
              <div className="text-xs text-navy-500 mb-1">Checklist</div>
              <div className="text-xl font-bold text-navy-800">{preview.checklist.progress}%</div>
            </div>
            <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-4">
              <div className="text-xs text-navy-500 mb-1">Documents</div>
              <div className="text-xl font-bold text-navy-800">{preview.documents.obtained + documentsNotApplicable} / {preview.documents.total}</div>
              <div className="text-[11px] text-navy-500">obtenus ou non concernés</div>
            </div>
          </div>

          {/* Patrimoine preview */}
          <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-5">
            <h3 className="font-semibold text-navy-800 mb-3">Patrimoine</h3>
            {preview.patrimoine.assets.length === 0 ? (
              <p className="text-sm text-navy-500 italic">Aucun bien enregistré.</p>
            ) : (
              <div className="space-y-2">
                {preview.patrimoine.assets.map((a) => (
                  <div key={a.id} className="flex justify-between text-sm">
                    <span className="text-navy-600">{a.label}</span>
                    <span className="font-medium text-navy-800">{fmtEUR(Number(a.value))}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-navy-900/10 flex justify-between text-sm font-bold">
                  <span className="text-navy-800">Total</span>
                   <span className="text-navy-800">{fmtEUR(preview.patrimoine.total)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Checklist preview */}
          <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-5">
            <h3 className="font-semibold text-navy-800 mb-3">
              Checklist ({preview.checklist.completed}/{preview.checklist.total})
            </h3>
            <div className="space-y-1.5">
              {preview.checklist.items.slice(0, 8).map((item) => (
                <div key={item.id} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 size={14} className={item.isCompleted ? 'text-green-500' : 'text-navy-200'} />
                  <span className={item.isCompleted ? 'text-navy-500 line-through' : 'text-navy-700'}>
                    {item.title}
                  </span>
                </div>
              ))}
              {preview.checklist.items.length > 8 && (
                <p className="text-xs text-navy-500 pl-6">
                  + {preview.checklist.items.length - 8} autres étapes...
                </p>
              )}
            </div>
          </div>

          {/* Documents preview */}
          <div className="bg-paper-50 rounded-xl border border-navy-900/10 p-5">
            <h3 className="font-semibold text-navy-800 mb-3">
              Documents ({preview.documents.obtained} obtenus · {documentsNotApplicable} non concernés / {preview.documents.total})
            </h3>
            {preview.documents.items.length === 0 ? (
              <p className="text-sm text-navy-500 italic">Aucun document suivi.</p>
            ) : (
              <div className="space-y-1.5">
                {preview.documents.items.map((d) => {
                  const statusStyle =
                    d.status === 'obtenu' ? 'text-green-600' :
                    d.status === 'en_cours' ? 'text-navy-600' :
                    d.status === 'non_concerne' ? 'text-slate-500' : 'text-amber-600'
                  const statusLabel =
                    d.status === 'obtenu' ? 'Obtenu' :
                    d.status === 'en_cours' ? 'En cours' :
                    d.status === 'non_concerne' ? 'Non concerné' : 'À fournir'
                  return (
                    <div key={d.id} className="flex items-center gap-2 text-sm">
                      <span className="text-navy-700">{d.name}</span>
                      <span className={`ml-auto text-xs ${statusStyle}`}>{statusLabel}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Disclaimer */}
          <div className="bg-amber-50 border border-amber-200/60 rounded-xl p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700">
                Ce dossier est un outil de préparation. Il ne constitue en aucun cas un conseil juridique ou fiscal.
                Consultez impérativement un notaire pour toute décision relative à votre transmission patrimoniale.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function PriorDonationHistoryEditor({
  title,
  history,
  onChange,
}: {
  title: string
  history: PriorDonation[]
  onChange: (update: (history: PriorDonation[]) => PriorDonation[]) => void
}) {
  return (
    <section className="rounded-xl border border-navy-900/10 p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold text-navy-700">{title}</h3>
        <button
          type="button"
          onClick={() => onChange(entries => [...entries, emptyPriorDonation()])}
          className="inline-flex min-h-11 items-center rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs font-medium text-navy-700 hover:bg-navy-50"
        >Ajouter un don</button>
      </div>
      {history.length === 0 ? <p className="text-xs text-navy-500">Aucun don antérieur saisi.</p> : (
        <div className="space-y-3">
          {history.map((donation, donationIndex) => (
            <div key={donationIndex} className="grid grid-cols-1 gap-2 rounded-lg bg-navy-50/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-[11px] text-navy-500">Régime
                <select
                  value={donation.regime}
                  onChange={event => onChange(entries => entries.map((entry, index) => index === donationIndex ? { ...entry, regime: event.target.value as PriorDonation['regime'] } : entry))}
                  className="mt-1 min-h-11 w-full rounded-md border border-navy-200 bg-paper-50 px-2 py-1.5 text-xs"
                >
                  {PRIOR_DONATION_REGIMES.map(regime => <option key={regime} value={regime}>{regime === 'ordinaire' ? 'Ordinaire' : regime === '790G' ? '790 G' : regime === '790Abis' ? '790 A bis' : 'Inconnu'}</option>)}
                </select>
              </label>
              <label className="text-[11px] text-navy-500">Date
                <input type="date" value={donation.date} max={localDateInputValue()} onChange={event => onChange(entries => entries.map((entry, index) => index === donationIndex ? { ...entry, date: event.target.value } : entry))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 bg-paper-50 px-2 py-1.5 text-xs" />
                {donation.regime === '790Abis' && donation.date && (donation.date < '2025-02-15' || donation.date > '2026-12-31') && <span role="status" className="mt-1 block text-[11px] leading-relaxed text-amber-700">Cette date est hors de la période du 15 février 2025 au 31 décembre 2026 : vérifiez le régime déclaré.</span>}
              </label>
              <label className="text-[11px] text-navy-500">Montant (€)
                <input type="number" min="1" step="1" value={donation.montant || ''} onChange={event => onChange(entries => entries.map((entry, index) => index === donationIndex ? { ...entry, montant: Number(event.target.value) || 0 } : entry))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 bg-paper-50 px-2 py-1.5 text-xs" />
              </label>
              <label className="text-[11px] text-navy-500">Droits déjà payés (€)
                <input type="number" min="0" step="1" value={donation.droitsPayes ?? ''} onChange={event => onChange(entries => entries.map((entry, index) => index === donationIndex ? { ...entry, droitsPayes: event.target.value === '' ? null : Number(event.target.value) } : entry))} className="mt-1 min-h-11 w-full rounded-md border border-navy-200 bg-paper-50 px-2 py-1.5 text-xs" />
              </label>
              <button type="button" onClick={() => onChange(entries => entries.filter((_, index) => index !== donationIndex))} className="inline-flex min-h-11 items-center justify-self-start text-xs text-red-600 hover:text-red-800">Supprimer ce don</button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
