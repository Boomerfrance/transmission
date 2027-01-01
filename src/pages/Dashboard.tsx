import { Link } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  Landmark,
  FileText,
  Calculator,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileDown,
  CalendarClock,
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { assets as assetsApi, canvas as canvasApi, documents as docsApi, checklist as checklistApi, family as familyApi, activity as activityApi, invitations as invitationsApi, type FamilyActivityEvent, type Invitation } from '../lib/api'
import { getDashboardJourney, type DashboardMilestoneId } from '../lib/dashboard-journey'
import { getDashboardActivityPresentation } from '../lib/dashboard-activity'
import { hasReviewedEstimate } from '../lib/estimate-review'
import { getDifferingCanvasQuestions } from '../lib/canvas-responses'
import { canvasQuestionCount, canvasQuestionTitles } from '../lib/canvas-questionnaire'

const tools = [
  {
    icon: Users,
    title: 'Structure familiale',
    desc: 'Ajoutez ou mettez à jour les personnes concernées.',
    to: '/arbre-familial',
  },
  {
    icon: Landmark,
    title: 'Patrimoine',
    desc: 'Inventoriez vos biens et vos dettes.',
    to: '/patrimoine',
  },
  {
    icon: Sparkles,
    title: 'Canvas familial',
    desc: 'Ajoutez votre point de vue séparément et repérez les sujets à discuter.',
    to: '/canvas-familial',
  },
  {
    icon: FileText,
    title: 'Documents',
    desc: 'Rassemblez les pièces utiles au rendez-vous.',
    to: '/documents',
  },
  {
    icon: CheckCircle2,
    title: 'Checklist',
    desc: 'Suivez les autres étapes de préparation.',
    to: '/checklist',
  },
  {
    icon: Calculator,
    title: 'Simulateur',
    desc: 'Explorez une estimation indicative de succession ou de donation.',
    to: '/simulateur',
  },
  {
    icon: FileDown,
    title: 'Dossier Notaire',
    desc: 'Relisez et exportez votre dossier de préparation.',
    to: '/dossier',
  },
  {
    icon: CalendarClock,
    title: 'Préparer le rendez-vous',
    desc: 'Transformez votre dossier en ordre du jour à emporter chez le notaire.',
    to: '/rendez-vous-notaire',
  },
]

interface SituationPrompt {
  id: string
  title: string
  detail: string
  route: string
  cta: string
}

interface DashboardActivityEntry extends FamilyActivityEvent {
  actionLabel: string
  subject: string
  route: string
}

export default function Dashboard() {
  const { user, canEditFamily } = useAuth()
  const [assetCount, setAssetCount] = useState(0)
  const [familyCount, setFamilyCount] = useState(0)
  const [familyReferenceNeedsReview, setFamilyReferenceNeedsReview] = useState(false)
  const [canvasAnswered, setCanvasAnswered] = useState(0)
  const [canvasPersonalAnswered, setCanvasPersonalAnswered] = useState(0)
  const [canvasOpenQuestionCount, setCanvasOpenQuestionCount] = useState(0)
  const [canvasOpenQuestionLabels, setCanvasOpenQuestionLabels] = useState<string[]>([])
  const [canvasOpenQuestionId, setCanvasOpenQuestionId] = useState<string | null>(null)
  const [docsObtained, setDocsObtained] = useState(0)
  const [docsNotApplicable, setDocsNotApplicable] = useState(0)
  const [docsTotal, setDocsTotal] = useState(0)
  const [checkDone, setCheckDone] = useState(0)
  const [checkTotal, setCheckTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [partialLoadError, setPartialLoadError] = useState(false)
  const [unavailableMilestones, setUnavailableMilestones] = useState<DashboardMilestoneId[]>([])
  const [activity, setActivity] = useState<DashboardActivityEntry[] | null>(null)
  const [pendingInvitations, setPendingInvitations] = useState<Invitation[] | null>(null)
  const [acceptedInvitationCount, setAcceptedInvitationCount] = useState(0)
  const [invitationsLoading, setInvitationsLoading] = useState(true)
  const [invitationsError, setInvitationsError] = useState(false)
  const [estimateReviewed, setEstimateReviewed] = useState(false)
  const [situationPrompts, setSituationPrompts] = useState<SituationPrompt[]>([])
  const [showAllSituationPrompts, setShowAllSituationPrompts] = useState(false)

  const loadInvitations = useCallback(async () => {
    setInvitationsLoading(true)
    setInvitationsError(false)
    try {
      const data = await invitationsApi.list()
      setPendingInvitations(data.sent.filter((invitation) => invitation.status === 'pending'))
      setAcceptedInvitationCount(data.sent.filter((invitation) => invitation.status === 'accepted').length)
      return data.sent
    } catch {
      setPendingInvitations(null)
      setAcceptedInvitationCount(0)
      setInvitationsError(true)
      return null
    } finally {
      setInvitationsLoading(false)
    }
  }, [])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const [assetsResult, canvasResult, canvasResponsesResult, docsResult, checklistResult, familyResult, familyReferenceResult, activityResult, invitationResult] = await Promise.allSettled([
        assetsApi.list(),
        canvasApi.list(),
        canvasApi.listResponses(),
        docsApi.list(),
        checklistApi.list(),
        familyApi.listMembers(),
        familyApi.getReferencePerson(),
        activityApi.list(),
        loadInvitations(),
      ])
      const unavailable: DashboardMilestoneId[] = []
      const assetList = assetsResult.status === 'fulfilled' ? assetsResult.value : null
      const canvasList = canvasResult.status === 'fulfilled' ? canvasResult.value : null
      const canvasResponsesList = canvasResponsesResult.status === 'fulfilled' ? canvasResponsesResult.value : null
      const docsList = docsResult.status === 'fulfilled' ? docsResult.value : null
      const checkList = checklistResult.status === 'fulfilled' ? checklistResult.value : null
      const familyList = familyResult.status === 'fulfilled' ? familyResult.value : null
      const familyReference = familyReferenceResult.status === 'fulfilled' ? familyReferenceResult.value : null

      if (!familyList || !familyReference) unavailable.push('family')
      if (!assetList) unavailable.push('patrimony')
      if (!canvasList || !canvasResponsesList) unavailable.push('canvas')
      if (!docsList) unavailable.push('documents')
      if (!checkList) unavailable.push('checklist')
      const allMilestonesUnavailable = unavailable.length === 6
      setUnavailableMilestones(unavailable)
      setPartialLoadError(unavailable.length > 0 && !allMilestonesUnavailable)
      setLoadError(allMilestonesUnavailable)

      if (allMilestonesUnavailable) {
        setActivity(null)
        return
      }

      const answeredCanvas = canvasList?.filter((answer) => answer.answer.trim().length > 0) ?? []
      const canvasOpenQuestions = new Map<string, { sectionId: string; questionId: string }>()
      canvasList?.filter((answer) => answer.agreementStatus === 'needs_discussion').forEach((answer) => {
        canvasOpenQuestions.set(`${answer.sectionId}-${answer.questionId}`, {
          sectionId: answer.sectionId,
          questionId: answer.questionId,
        })
      })
      getDifferingCanvasQuestions(canvasList ?? [], canvasResponsesList ?? []).forEach((question) => {
        canvasOpenQuestions.set(`${question.sectionId}-${question.questionId}`, question)
      })
      setAssetCount(assetList?.length ?? 0)
      setFamilyCount(familyList?.length ?? 0)
      setFamilyReferenceNeedsReview(familyReference?.needsReview ?? false)
      setCanvasAnswered(answeredCanvas.length)
      setCanvasPersonalAnswered(canvasResponsesList?.filter((response) =>
        response.respondentUserId === user?.id && response.answer.trim().length > 0,
      ).length ?? 0)
      setCanvasOpenQuestionCount(canvasOpenQuestions.size)
      setCanvasOpenQuestionId([...canvasOpenQuestions.values()][0]?.questionId ?? null)
      setCanvasOpenQuestionLabels([...canvasOpenQuestions.values()]
        .map((question) => canvasQuestionTitles[question.questionId] || 'Réponse du Canvas'))
      const prompts: SituationPrompt[] = []
      const otherUnionAnswer = canvasList?.find((answer) => answer.questionId === 'children_other_union')?.answer
      if (otherUnionAnswer === 'Non' || otherUnionAnswer === 'Je ne sais pas') {
        prompts.push({
          id: 'blended-family',
          title: 'Liens familiaux à vérifier',
          detail: 'Vous avez indiqué que les enfants ne sont pas tous issus de la même union, ou que ce point reste à confirmer. Vérifiez les liens dans l’arbre familial et demandez au notaire de confirmer les droits civils.',
          route: '/arbre-familial',
          cta: 'Vérifier la famille',
        })
      }
      if (canvasList?.some((answer) => answer.questionId === 'special_situations' && answer.answer.trim().length > 0)) {
        prompts.push({
          id: 'special-situation',
          title: 'Situation particulière à examiner',
          detail: 'Vous avez décrit une situation particulière dans le Canvas. Notez les faits et les pièces utiles pour demander au notaire quelles conséquences sont à examiner.',
          route: '/dossier#notary-questions-heading',
          cta: 'Préparer les questions',
        })
      }
      if (canvasList?.some((answer) => answer.questionId === 'main_residence' && answer.answer.startsWith('Oui'))) {
        prompts.push({
          id: 'main-residence-priority',
          title: 'Maintien dans la résidence à préparer',
          detail: 'Vous avez indiqué que le maintien du conjoint dans la résidence principale est important. Faites vérifier les titres de propriété, les quotes-parts et les options possibles avec le notaire.',
          route: '/dossier#notary-questions-heading',
          cta: 'Préparer les questions',
        })
      }
      if (canvasList?.some((answer) => answer.questionId === 'protection_priority' && answer.answer === 'Un enfant en particulier')) {
        prompts.push({
          id: 'unequal-protection-priority',
          title: 'Souhait de protection à préciser',
          detail: 'Vous avez indiqué vouloir protéger un enfant en particulier. Demandez au notaire quelles options et quelles limites s’appliquent à votre situation familiale.',
          route: '/dossier#notary-questions-heading',
          cta: 'Préparer les questions',
        })
      }
      if (canvasList?.some((answer) => answer.questionId === 'existing_donations'
        && answer.answer !== 'Non, aucune' && answer.answer.trim().length > 0)) {
        prompts.push({
          id: 'prior-gifts',
          title: 'Donations antérieures à intégrer',
          detail: 'Vous avez signalé des donations antérieures ou un doute. Renseignez-les par bénéficiaire avant d’interpréter une estimation.',
          route: '/dossier#prior-donations',
          cta: 'Renseigner les donations',
        })
      }
      if (assetList?.some((asset) => asset.category === 'immobilier')) {
        prompts.push({
          id: 'property',
          title: 'Biens immobiliers repérés',
          detail: 'Faites confirmer la propriété, les quotes-parts et les valeurs à retenir dans l’inventaire.',
          route: '/dossier#notary-questions-heading',
          cta: 'Préparer les questions',
        })
      }
      if (assetList?.some((asset) => asset.category === 'financier' && /assurance[\s-]?vie/i.test(asset.label))) {
        prompts.push({
          id: 'life-insurance',
          title: 'Contrat d’assurance-vie à documenter',
          detail: 'Le simulateur ne prend pas en compte les clauses ni les versements de ce contrat. Préparez le nom de l’assureur, la clause bénéficiaire et les dates de versement pour les vérifier avec le notaire ou l’assureur.',
          route: '/dossier#notary-questions-heading',
          cta: 'Préparer les questions',
        })
      }
      if (assetList?.some((asset) => asset.category === 'professionnel')) {
        prompts.push({
          id: 'business-assets',
          title: 'Actifs professionnels repérés',
          detail: 'Le simulateur ne modélise pas la transmission d’entreprise. Demandez au notaire et à l’expert-comptable quelles évaluations et pièces préparer.',
          route: '/documents?category=patrimoine',
          cta: 'Ajouter une pièce patrimoniale',
        })
      }
      const promptPriority = [
        'prior-gifts',
        'blended-family',
        'unequal-protection-priority',
        'main-residence-priority',
        'special-situation',
        'property',
        'life-insurance',
        'business-assets',
      ]
      prompts.sort((first, second) => promptPriority.indexOf(first.id) - promptPriority.indexOf(second.id))
      setSituationPrompts(prompts)
      setDocsObtained(docsList?.filter((document) => document.status === 'obtenu').length ?? 0)
      setDocsNotApplicable(docsList?.filter((document) => document.status === 'non_concerne').length ?? 0)
      setDocsTotal(docsList?.length ?? 0)
      setCheckDone(checkList?.filter((item) => item.isCompleted).length ?? 0)
      setCheckTotal(checkList?.length ?? 0)

      const sentInvitations = invitationResult.status === 'fulfilled' ? invitationResult.value : null

      const context = {
        assets: new Map((assetList ?? []).map((asset) => [asset.id, asset.label])),
        canvas: new Map((canvasList ?? []).map((answer) => [answer.id, canvasQuestionTitles[answer.questionId] || 'Réponse du Canvas'])),
        checklist: new Map((checkList ?? []).map((item) => [item.id, item.title])),
        documents: new Map((docsList ?? []).map((document) => [document.id, document.name])),
        familyMembers: new Map((familyList ?? []).map((member) => [member.id, member.name])),
        invitations: new Map((sentInvitations ?? []).map((invitation) => [invitation.id, invitation.inviteeEmail])),
      }
      setActivity(activityResult.status === 'fulfilled'
        ? activityResult.value.map((event) => {
            const presentation = getDashboardActivityPresentation(event, context)
            return { ...event, actionLabel: presentation.action, subject: presentation.subject, route: presentation.route }
          })
        : null)

    } catch {
      // Do not turn unavailable data into empty states or show new-user onboarding.
      setLoadError(true)
      setPartialLoadError(false)
    } finally {
      setLoading(false)
    }
  }, [loadInvitations, user?.id])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    setEstimateReviewed(user?.id ? hasReviewedEstimate(user.id) : false)
  }, [user?.id])

  const journey = getDashboardJourney({
    familyCount,
    familyReferenceNeedsReview,
    canEditFamily,
    assetCount,
    canvasAnswered,
    canvasTotal: canvasQuestionCount,
    canEditSharedCanvas: canEditFamily,
    canvasPersonalAnswered,
    canvasOpenQuestionCount,
    canvasOpenQuestionLabels,
    canvasOpenQuestionId,
    docsObtained,
    docsNotApplicable,
    docsTotal,
    checklistDone: checkDone,
    checklistTotal: checkTotal,
    estimateReviewed,
    unavailableMilestones,
  })

  const firstName = user?.name?.trim().split(/\s+/)[0] || ''

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading}>
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertCircle size={22} />
        </div>
        <p className="mb-1 text-sm font-medium text-amber-800">Tableau de bord indisponible</p>
        <h1 className="mb-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Vos données n’ont pas pu être chargées.</h1>
        <p className="mb-6 max-w-xl text-sm leading-relaxed text-navy-600">
          Le service n’a pas répondu à toutes les demandes. Nous ne pouvons pas confirmer l’état de votre espace pour le moment.
        </p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button
          type="button"
          onClick={() => { if (!loading) void loadDashboard() }}
          aria-disabled={loading}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900 aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {loading ? 'Nouvelle tentative…' : 'Réessayer'}
        </button>
      </section>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8 border-b border-navy-900/10 pb-6">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">Tableau de bord</p>
        <h1 className="mb-2 font-serif text-[2rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 sm:text-[2.5rem]">
          {firstName ? `Bonjour, ${firstName}` : 'Bonjour'}
        </h1>
        <p className="text-[15px] leading-7 text-navy-600">
          Voici l’avancement de la préparation de votre transmission patrimoniale.
        </p>
      </div>

      {partialLoadError && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between" role="status">
          <p>Une partie de vos informations n’a pas pu être chargée. Les étapes concernées sont signalées comme indisponibles.</p>
          <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="min-h-11 shrink-0 rounded-lg border border-amber-300 bg-paper-50 px-3 font-semibold hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:cursor-wait disabled:opacity-60">
            {loading ? 'Rechargement…' : 'Recharger les données'}
          </button>
        </div>
      )}

      {/* Guided next step and observable preparation progress */}
      {loading ? (
        <div className="mb-8 rounded-xl border border-navy-900/10 bg-paper-50 p-6 text-sm text-navy-500" role="status">
          Chargement de votre prochaine étape…
        </div>
      ) : (
        <section className="lf-ink relative mb-8 overflow-hidden rounded-2xl border border-gold-300/20 p-6 text-paper-50 shadow-md sm:p-8" aria-labelledby="next-step-title">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-40" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full border border-paper-50/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full border border-gold-300/15" aria-hidden="true" />
          <div className="relative grid gap-8 md:grid-cols-[minmax(0,1.35fr)_minmax(240px,0.65fr)] md:items-end">
            <div>
              <div className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300">
                <Sparkles size={14} aria-hidden="true" /> Votre prochain pas
              </div>
              <h2 id="next-step-title" className="max-w-xl font-serif text-[1.9rem] font-medium leading-[1.1] tracking-[-0.025em] text-paper-50 sm:text-[2.4rem]">
                {journey.nextAction.title}
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-6 text-paper-100/72">
                {journey.nextAction.detail}
              </p>
              {journey.nextAction.id === 'refresh' ? (
                <button
                  type="button"
                  onClick={() => void loadDashboard()}
                  disabled={loading}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold-400 px-4 py-2.5 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
                >
                  {journey.nextAction.cta} <ArrowRight size={16} />
                </button>
              ) : (
                <Link
                  to={journey.nextAction.route}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold-400 px-4 py-2.5 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {journey.nextAction.cta}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-paper-50/5 p-4 sm:p-5">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-paper-100/60">Étapes de préparation suivies</p>
                  <p className="mt-1 font-serif text-[1.9rem] font-medium leading-none tabular-nums text-paper-50">{journey.completedCount}<span className="text-base font-normal text-paper-100/65"> / {journey.totalCount}</span></p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-gold-300">{journey.progress}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-paper-50/10"
                role="progressbar"
                aria-label="Étapes de préparation suivies dans l’application"
                aria-valuemin={0}
                aria-valuemax={journey.totalCount}
                aria-valuenow={journey.completedCount}
              >
                <div className="h-full rounded-full bg-gold-400 transition-[width] duration-500" style={{ width: `${journey.progress}%` }} />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-paper-100/65">
                Ce score décrit les étapes suivies dans l’application. Il ne garantit pas que les informations familiales ou patrimoniales soient exhaustives, ni que les droits soient validés.
              </p>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-1" aria-label="Étapes de préparation">
                {journey.milestones.map((milestone) => (
                  <li key={milestone.id}>
                    <Link
                      to={milestone.route}
                      aria-label={`${milestone.title}: ${milestone.progressLabel}`}
                      className="group -mx-2 flex min-h-11 items-start gap-2 rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-paper-50/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
                    >
                      <CheckCircle2 size={14} className={`mt-0.5 shrink-0 ${milestone.complete ? 'text-emerald-300' : 'text-white/30'}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className={`block group-hover:text-paper-50 ${milestone.complete ? 'text-emerald-200' : 'text-paper-100/85'}`}>{milestone.title}</span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-paper-100/65">{milestone.progressLabel}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {!loading && situationPrompts.length > 0 && (
        <section className="mb-8 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6" aria-labelledby="situation-prompts-heading">
          <div className="mb-4 flex items-start gap-3">
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 id="situation-prompts-heading" className="font-serif text-xl font-semibold text-navy-950">À vérifier pour votre situation</h2>
              <p className="mt-1 text-xs leading-relaxed text-navy-600">Ces rappels s’appuient sur les informations de votre espace et préparent les échanges avec vos professionnels.</p>
            </div>
          </div>
          <ul id="situation-prompts-list" className="grid gap-3 md:grid-cols-2">
            {situationPrompts.slice(0, showAllSituationPrompts ? situationPrompts.length : 3).map((prompt) => (
              <li key={prompt.id} className="rounded-xl border border-amber-200/80 bg-paper-50 p-4">
                <h3 className="text-sm font-semibold text-navy-800">{prompt.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-navy-600">{prompt.detail}</p>
                <Link to={prompt.route} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-navy-800 underline underline-offset-2 hover:text-amber-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700">
                  {prompt.cta}<ArrowRight size={13} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {situationPrompts.length > 3 && (
            <button
              type="button"
              aria-controls="situation-prompts-list"
              aria-expanded={showAllSituationPrompts}
              onClick={() => setShowAllSituationPrompts((current) => !current)}
              className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-paper-50 px-3 text-sm font-semibold text-navy-800 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
            >
              {showAllSituationPrompts ? 'Réduire la liste' : `Afficher les ${situationPrompts.length - 3} autres points`}
            </button>
          )}
        </section>
      )}

      {/* Tools remain available without competing with the primary next step. */}
      <section className="mb-8" aria-labelledby="tools-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="tools-heading" className="font-serif text-[1.5rem] font-semibold tracking-[-0.02em] text-navy-950">Vos espaces de préparation</h2>
            <p className="mt-1 text-sm text-navy-500">Revenez à chaque outil quand vous en avez besoin.</p>
          </div>
          <span className="hidden text-xs text-navy-500 sm:inline">Le simulateur reste exploratoire</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map(({ icon: Icon, title, desc, to }) => {
            const toolDescription = to === '/canvas-familial' && !canEditFamily
              ? 'Consultez les réponses communes et ajoutez votre point de vue personnel sans modifier les réponses partagées.'
              : desc

            return (
            <Link key={to} to={to} className="group rounded-xl border border-navy-900/10 bg-paper-50 p-4 transition-all hover:border-navy-900/20 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-700 transition-colors group-hover:bg-gold-50 group-hover:text-gold-700">
                  <Icon size={18} />
                </span>
                <ArrowRight size={15} className="text-navy-500 transition-transform group-hover:translate-x-0.5 group-hover:text-navy-700" aria-hidden="true" />
              </div>
              <h3 className="font-serif text-[1.05rem] font-semibold text-navy-900">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy-500">{toolDescription}</p>
            </Link>
            )
          })}
        </div>
      </section>

      {/* AI Assistant hint */}
      <section className="mb-8 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.6fr)]" aria-label="Collaboration familiale">
        <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-5" aria-labelledby="activity-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="activity-heading" className="font-serif text-[1.2rem] font-semibold text-navy-950">Contributions récentes</h2>
            <span className="text-xs text-navy-500">Dans cet espace familial</span>
          </div>
          {activity === null ? (
            <div className="text-sm leading-relaxed text-navy-500" role="status">
              <p>Les contributions récentes sont momentanément indisponibles.</p>
              <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="mt-2 min-h-11 rounded-md px-2 font-medium text-navy-800 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-50">
                Réessayer
              </button>
            </div>
          ) : activity.length > 0 ? (
            <ul className="space-y-3">
              {activity.slice(0, 6).map((event) => (
                <li key={event.id} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-gold-500" aria-hidden="true" />
                  <span className="text-navy-700">
                    <strong className="font-medium">{event.actorName}</strong>{' '}
                    {event.actionLabel}{' '}
                    <Link to={event.route} className="font-medium text-navy-800 underline decoration-navy-200 underline-offset-2 hover:text-gold-700">{event.subject}</Link>.
                    <span className="mt-0.5 block text-xs text-navy-500">
                      {new Date(event.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-relaxed text-navy-500">Les contributions de votre famille apparaîtront ici au fil de la préparation.</p>
          )}
        </div>

        <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-5" aria-labelledby="collaboration-heading">
          <h2 id="collaboration-heading" className="font-serif text-[1.2rem] font-semibold text-navy-950">Préparer à plusieurs</h2>
          {pendingInvitations === null ? (
            <div className="mt-3 text-sm text-navy-500" role={invitationsLoading ? 'status' : 'alert'}>
              <p>{invitationsLoading ? 'Chargement des invitations…' : 'État des invitations momentanément indisponible.'}</p>
              {invitationsError && (
                <button type="button" onClick={() => void loadInvitations()} disabled={invitationsLoading} className="mt-2 min-h-11 rounded-md px-2 font-medium text-navy-800 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-50">
                  Réessayer
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-navy-600">
                {pendingInvitations.length > 0
                  ? `${pendingInvitations.length} invitation${pendingInvitations.length > 1 ? 's' : ''} en attente de réponse.`
                  : acceptedInvitationCount > 0
                    ? `${acceptedInvitationCount} proche${acceptedInvitationCount > 1 ? 's ont' : ' a'} rejoint cet espace.`
                    : canEditFamily
                      ? 'Invitez un proche pour préparer le dossier ensemble.'
                      : 'Consultez les invitations reçues dans votre espace familial.'}
              </p>
              {!canEditFamily && (
                <p className="mt-2 text-xs leading-relaxed text-navy-500">
                  Vous pouvez ajouter votre point de vue personnel au Canvas; seuls le propriétaire et les éditeurs peuvent modifier les données communes ou inviter des proches.
                </p>
              )}
              {pendingInvitations.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-xs text-navy-500" aria-label="Invitations en attente">
                  {pendingInvitations.slice(0, 3).map((invitation) => (
                    <li key={invitation.id} className="truncate">En attente : {invitation.inviteeEmail}</li>
                  ))}
                  {pendingInvitations.length > 3 && <li>Et {pendingInvitations.length - 3} autre(s)…</li>}
                </ul>
              )}
              <Link to="/invitations" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-navy-200 px-3 py-2 text-sm font-medium text-navy-700 hover:border-navy-300 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500">
                {!canEditFamily ? 'Voir les invitations' : pendingInvitations.length > 0 ? 'Gérer les invitations' : 'Inviter un proche'}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </>
          )}
          <p className="mt-4 border-t border-navy-900/10 pt-3 text-xs leading-relaxed text-navy-500">
            Le Canvas distingue la réponse partagée des points de vue personnels. Les accords signalés restent saisis par une personne et ne confirment pas l’accord de chaque proche.
          </p>
        </div>
      </section>

      {/* Assistant entry point and data use disclosure */}
      <section aria-labelledby="assistant-prompt-title" className="rounded-xl border border-gold-300/50 bg-paper-50 p-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-gold-100 text-gold-600 flex items-center justify-center flex-shrink-0">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 id="assistant-prompt-title" className="mb-1 font-serif text-[1.2rem] font-semibold text-navy-950">Assistant IA disponible</h2>
            <p className="text-sm text-navy-600">
              Posez une question générale sur la transmission patrimoniale, la fiscalité successorale ou la préparation du dossier notaire.
            </p>
            <p className="mt-3 rounded-lg border border-gold-200/70 bg-paper-100/70 px-3 py-2 text-xs leading-relaxed text-navy-600">
              Votre message et l’historique sont transmis à OpenRouter et enregistrés dans votre compte. Le contexte familial reste désactivé jusqu’à ce que vous l’activiez dans l’assistant.{' '}
              <Link to="/mentions-legales?tab=rgpd" className="font-semibold text-navy-800 underline underline-offset-2 hover:text-gold-800">Détails sur les données</Link>
            </p>
            <Link to="/assistant" className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-gold-800 hover:text-gold-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
              Ouvrir l’assistant
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
