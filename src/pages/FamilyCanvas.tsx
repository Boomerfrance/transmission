import { useState, useEffect, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  UserPlus,
  Heart,
  Home,
  Shield,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Save,
  Loader2,
} from 'lucide-react'
import { canvas as canvasApi, type CanvasAnswer, type CanvasResponse, type CanvasAgreementStatus, type CanvasParticipant } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { getDifferingCanvasQuestions, getPersonalPerspectiveProgress } from '../lib/canvas-responses'

interface Section {
  id: string
  icon: React.ElementType
  title: string
  subtitle: string
  questions: {
    id: string
    label: string
    type: 'text' | 'textarea' | 'select' | 'scale'
    options?: string[]
    placeholder?: string
  }[]
}

const sections: Section[] = [
  {
    id: 'values',
    icon: Heart,
    title: 'Valeurs familiales',
    subtitle: 'Ce qui compte le plus pour votre famille',
    questions: [
      {
        id: 'core_values',
        label: 'Quelles sont les 3 valeurs les plus importantes de votre famille ?',
        type: 'textarea',
        placeholder: 'Ex : solidarité, éducation, prudence financière...',
      },
      {
        id: 'transmission_goal',
        label: "Quel est l'objectif principal de votre transmission ?",
        type: 'select',
        options: [
          'Équité entre les héritiers',
          'Protection du conjoint',
          'Préservation du patrimoine familial',
          'Soutien aux projets des enfants',
          'Optimisation fiscale',
          'Autre',
        ],
      },
      {
        id: 'family_story',
        label: "Y a-t-il une histoire familiale à préserver dans la transmission ?",
        type: 'textarea',
        placeholder: 'Maison de famille, entreprise familiale, tradition...',
      },
    ],
  },
  {
    id: 'family',
    icon: Users,
    title: 'Structure familiale',
    subtitle: 'Les personnes concernées par la transmission',
    questions: [
      {
        id: 'family_situation',
        label: 'Situation matrimoniale',
        type: 'select',
        options: ['Marié(e) — Communauté réduite aux acquêts', 'Marié(e) — Séparation de biens', 'Marié(e) — Communauté universelle', 'Pacsé(e)', 'Concubin(e)', 'Célibataire', 'Veuf/Veuve', 'Divorcé(e)'],
      },
      {
        id: 'children_desc',
        label: 'Décrivez brièvement vos enfants (âge, situation)',
        type: 'textarea',
        placeholder: 'Ex : 2 enfants — Marie (32 ans, mariée, 2 enfants) et Paul (28 ans, célibataire)',
      },
      {
        id: 'children_other_union',
        label: 'Les enfants concernés sont-ils tous issus de la même union ?',
        type: 'select',
        options: ['Oui', 'Non', 'Je ne sais pas', 'Sans objet'],
      },
      {
        id: 'special_situations',
        label: 'Situations particulières à prendre en compte ?',
        type: 'textarea',
        placeholder: "Enfant handicapé, enfant d'un autre lit, enfant à l'étranger...",
      },
    ],
  },
  {
    id: 'housing',
    icon: Home,
    title: 'Résidence & biens clés',
    subtitle: 'Les biens importants de votre patrimoine',
    questions: [
      {
        id: 'main_residence',
        label: 'Souhaitez-vous que le conjoint puisse rester dans la résidence principale ?',
        type: 'select',
        options: ["Oui, c'est prioritaire", 'Oui, si possible', "Ce n'est pas une préoccupation", 'Non applicable'],
      },
      {
        id: 'key_assets',
        label: 'Quels biens ont une importance particulière (affective ou financière) ?',
        type: 'textarea',
        placeholder: "Maison de famille, portefeuille d'investissement, entreprise...",
      },
      {
        id: 'asset_wishes',
        label: 'Avez-vous des souhaits spécifiques pour certains biens ?',
        type: 'textarea',
        placeholder: 'Ex : La maison de Bretagne doit rester dans la famille...',
      },
    ],
  },
  {
    id: 'protection',
    icon: Shield,
    title: 'Protection & anticipation',
    subtitle: 'Protéger vos proches et anticiper',
    questions: [
      {
        id: 'protection_priority',
        label: 'Qui souhaitez-vous protéger en priorité ?',
        type: 'select',
        options: ['Le conjoint', 'Les enfants à parts égales', 'Un enfant en particulier', 'Les petits-enfants', 'Autre'],
      },
      {
        id: 'existing_donations',
        label: 'Avez-vous déjà réalisé des donations ?',
        type: 'select',
        options: ['Non, aucune', 'Oui, des donations simples', 'Oui, une donation-partage', "Oui, des donations avec réserve d'usufruit", 'Je ne suis pas sûr(e)'],
      },
      {
        id: 'concerns',
        label: 'Quelles sont vos principales inquiétudes concernant la transmission ?',
        type: 'textarea',
        placeholder: 'Conflits entre héritiers, fiscalité, complexité administrative...',
      },
    ],
  },
  {
    id: 'communication',
    icon: MessageSquare,
    title: 'Communication familiale',
    subtitle: 'Le dialogue autour de la transmission',
    questions: [
      {
        id: 'family_discussion',
        label: 'Avez-vous déjà abordé la transmission en famille ?',
        type: 'select',
        options: ['Oui, ouvertement', 'Partiellement, sans entrer dans les détails', "Non, c'est un sujet tabou", 'Non, mais nous souhaitons le faire'],
      },
      {
        id: 'alignment_level',
        label: 'Sur une échelle de 1 à 10, à quel point votre famille est-elle alignée sur la transmission ?',
        type: 'scale',
      },
      {
        id: 'additional_notes',
        label: 'Commentaires ou précisions supplémentaires',
        type: 'textarea',
        placeholder: 'Tout ce qui pourrait être utile pour préparer votre dossier...',
      },
    ],
  },
]

export default function FamilyCanvas() {
  const { canEditFamily, familyRole, user } = useAuth()
  const canSharePersonalPerspective = familyRole !== null
  const [currentSection, setCurrentSection] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [answerRecords, setAnswerRecords] = useState<Record<string, CanvasAnswer>>({})
  const [canvasResponses, setCanvasResponses] = useState<CanvasResponse[]>([])
  const [canvasParticipants, setCanvasParticipants] = useState<CanvasParticipant[]>([])
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({})
  const [responseSavingId, setResponseSavingId] = useState<string | null>(null)
  const [responseError, setResponseError] = useState<string | null>(null)
  const [responseStatus, setResponseStatus] = useState('')
  const [responseDeleteConfirmId, setResponseDeleteConfirmId] = useState<string | null>(null)
  const [pendingPersonalFocusQuestionId, setPendingPersonalFocusQuestionId] = useState<string | null>(null)
  const personalDetailsRefs = useRef<Record<string, HTMLDetailsElement | null>>({})
  const personalInputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [agreementSavingId, setAgreementSavingId] = useState<string | null>(null)
  const [canvasError, setCanvasError] = useState<string | null>(null)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [saveQueue, setSaveQueue] = useState<{ sectionId: string; questionId: string; answer: string }[]>([])
  const saveChainRef = useRef<Promise<void>>(Promise.resolve())
  const pendingSaveBatchesRef = useRef(0)
  const isMountedRef = useRef(true)

  const section = sections[currentSection]

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  const loadAnswers = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const [saved, savedResponses, participants] = await Promise.all([
        canvasApi.list(),
        canvasApi.listResponses(),
        canvasApi.listParticipants(),
      ])
      const map: Record<string, string> = {}
      saved.forEach((a: CanvasAnswer) => {
        map[a.questionId] = a.answer
      })
      setAnswers(map)
      setAnswerRecords(Object.fromEntries(saved.map((answer) => [answer.questionId, answer])))
      setCanvasResponses(savedResponses)
      setCanvasParticipants(participants)
      setResponseDrafts(Object.fromEntries(savedResponses
        .filter((response) => response.respondentUserId === user?.id)
        .map((response) => [response.questionId, response.answer])))
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    void loadAnswers()
  }, [loadAnswers])

  useEffect(() => {
    if (!pendingPersonalFocusQuestionId) return
    const details = personalDetailsRefs.current[pendingPersonalFocusQuestionId]
    const input = personalInputRefs.current[pendingPersonalFocusQuestionId]
    if (!details || !input) return
    details.open = true
    details.scrollIntoView({ behavior: 'smooth', block: 'center' })
    input.focus({ preventScroll: true })
    setPendingPersonalFocusQuestionId(null)
  }, [currentSection, pendingPersonalFocusQuestionId])

  // Flush save queue
  useEffect(() => {
    if (saveQueue.length === 0) return
    const timer = setTimeout(() => {
      const batch = [...saveQueue]
      setSaveQueue((current) => current.filter((queued) => !batch.some((item) =>
        item.sectionId === queued.sectionId && item.questionId === queued.questionId && item.answer === queued.answer)))
      pendingSaveBatchesRef.current += 1
      setSaving(true)

      const saveBatch = async () => {
        let batchSucceeded = true

        for (const item of batch) {
          try {
            const saved = await canvasApi.save(item)
            if (!isMountedRef.current) continue
            setAnswerRecords((prev) => {
              const current = prev[item.questionId]
              const answerChanged = Boolean(current && current.answer !== saved.answer)
              return {
                ...prev,
                [item.questionId]: {
                  ...saved,
                  answerActorName: saved.answerActorName ?? current?.answerActorName ?? null,
                  agreementStatus: saved.agreementStatus ?? (answerChanged ? 'not_reviewed' : current?.agreementStatus ?? 'not_reviewed'),
                  agreementActorName: saved.agreementActorName ?? (answerChanged ? null : current?.agreementActorName ?? null),
                  agreementAt: saved.agreementAt ?? (answerChanged ? null : current?.agreementAt ?? null),
                },
              }
            })
          } catch (err) {
            console.error('Save error:', err)
            batchSucceeded = false
            if (isMountedRef.current) {
              setCanvasError('Une réponse n’a pas pu être enregistrée. Vérifiez votre connexion puis utilisez « Tout sauvegarder » pour réessayer.')
            }
          }
        }

        pendingSaveBatchesRef.current -= 1
        if (isMountedRef.current) {
          setSaving(pendingSaveBatchesRef.current > 0)
          setLastSaved(batchSucceeded ? new Date() : null)
        }
      }

      saveChainRef.current = saveChainRef.current.then(saveBatch)
    }, 800) // debounce 800ms
    return () => clearTimeout(timer)
  }, [saveQueue])

  const updateAnswer = useCallback((qId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: value }))
    setCanvasError(null)
    setLastSaved(null)
    // Find which section this question belongs to
    const sec = sections.find((s) => s.questions.some((q) => q.id === qId))
    if (sec) {
      setSaveQueue((prev) => {
        // Replace any pending save for this question
        const filtered = prev.filter((p) => p.questionId !== qId)
        return [...filtered, { sectionId: sec.id, questionId: qId, answer: value }]
      })
    }
  }, [])

  const handleSaveAll = async () => {
    setSaving(true)
    setCanvasError(null)
    setLastSaved(null)
    try {
      // Save all current answers
      for (const sec of sections) {
        for (const q of sec.questions) {
          const val = answers[q.id]
          if (val && val.trim()) {
            const saved = await canvasApi.save({ sectionId: sec.id, questionId: q.id, answer: val })
            setAnswerRecords((prev) => {
              const current = prev[q.id]
              const answerChanged = Boolean(current && current.answer !== saved.answer)
              return {
                ...prev,
                [q.id]: {
                  ...saved,
                  answerActorName: saved.answerActorName ?? current?.answerActorName ?? null,
                  agreementStatus: saved.agreementStatus ?? (answerChanged ? 'not_reviewed' : current?.agreementStatus ?? 'not_reviewed'),
                  agreementActorName: saved.agreementActorName ?? (answerChanged ? null : current?.agreementActorName ?? null),
                  agreementAt: saved.agreementAt ?? (answerChanged ? null : current?.agreementAt ?? null),
                },
              }
            })
          }
        }
      }
      setLastSaved(new Date())
    } catch (err) {
      console.error('Save all error:', err)
      setCanvasError('Le Canvas n’a pas pu être entièrement enregistré. Réessayez.')
    }
    setSaving(false)
  }

  const setAgreementStatus = async (questionId: string, status: CanvasAgreementStatus) => {
    const record = answerRecords[questionId]
    if (!record || !answers[questionId]?.trim() || record.answer !== answers[questionId]) return

    setAgreementSavingId(record.id)
    setCanvasError(null)
    try {
      const result = await canvasApi.setAgreement(record.id, record.updatedAt, status)
      setAnswerRecords((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          agreementStatus: result.status,
          agreementActorName: result.actorName,
          agreementAt: result.createdAt,
        },
      }))
    } catch (err) {
      console.error('Agreement status save error:', err)
      setCanvasError(err instanceof Error
        ? err.message
        : 'Le statut de discussion n’a pas pu être enregistré. Réessayez.')
    } finally {
      setAgreementSavingId(null)
    }
  }

  const saveIndividualResponse = async (sectionId: string, questionId: string) => {
    const answer = responseDrafts[questionId]?.trim() ?? ''
    if (!answer || responseSavingId) return

    setResponseSavingId(questionId)
    setResponseError(null)
    setResponseStatus('')
    try {
      const saved = await canvasApi.saveResponse({ sectionId, questionId, answer })
      setCanvasResponses((current) => [
        ...current.filter((response) => response.id !== saved.id && !(response.questionId === questionId && response.respondentUserId === user?.id)),
        saved,
      ])
      setResponseDrafts((current) => ({ ...current, [questionId]: saved.answer }))
      setResponseStatus('Votre point de vue a été enregistré et partagé avec les membres de la famille.')
    } catch (error) {
      setResponseError(error instanceof Error ? error.message : 'Votre réponse personnelle n’a pas pu être enregistrée. Réessayez.')
    } finally {
      setResponseSavingId(null)
    }
  }

  const deleteIndividualResponse = async (questionId: string) => {
    if (responseSavingId) return
    setResponseSavingId(questionId)
    setResponseError(null)
    setResponseStatus('')
    try {
      await canvasApi.deleteResponse(questionId)
      setCanvasResponses((current) => current.filter((response) => !(response.questionId === questionId && response.respondentUserId === user?.id)))
      setResponseDrafts((current) => ({ ...current, [questionId]: '' }))
      setResponseStatus('Votre point de vue a été supprimé.')
    } catch (error) {
      setResponseError(error instanceof Error ? error.message : 'Votre réponse personnelle n’a pas pu être supprimée. Réessayez.')
    } finally {
      setResponseSavingId(null)
    }
  }

  // Count answered questions
  const answeredCount = Object.values(answers).filter((v) => v && v.trim().length > 0).length
  const totalQuestions = sections.reduce((n, s) => n + s.questions.length, 0)
  const progress = totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0
  const agreedCount = Object.values(answerRecords).filter((record) => answers[record.questionId] === record.answer && record.agreementStatus === 'agreed').length
  const discussionCount = Object.values(answerRecords).filter((record) => answers[record.questionId] === record.answer && record.agreementStatus === 'needs_discussion').length
  const differingQuestionKeys = new Set(getDifferingCanvasQuestions(Object.values(answerRecords), canvasResponses)
    .map((question) => `${question.sectionId}-${question.questionId}`))
  const responsesByParticipant = new Map<string, number>()
  canvasResponses.forEach((response) => {
    if (response.respondentUserId) {
      responsesByParticipant.set(response.respondentUserId, (responsesByParticipant.get(response.respondentUserId) ?? 0) + 1)
    }
  })
  const contributingParticipantCount = canvasParticipants.filter((participant) => responsesByParticipant.has(participant.userId)).length
  const personalQuestions = sections.flatMap((candidateSection, sectionIndex) => candidateSection.questions.map((question) => ({
    question,
    sectionIndex,
  })))
  const myPersonalResponses = user?.id
    ? canvasResponses.filter((response) => response.respondentUserId === user.id)
    : []
  const personalPerspectiveProgress = getPersonalPerspectiveProgress(
    personalQuestions.map(({ question, sectionIndex }) => ({ questionId: question.id, sectionIndex })),
    myPersonalResponses,
  )
  const myResponseCount = personalPerspectiveProgress.answeredCount
  const personalPerspectiveTarget = personalQuestions.find(({ question }) => question.id === personalPerspectiveProgress.target?.questionId)

  const openPersonalPerspective = () => {
    if (!personalPerspectiveTarget) return
    setPendingPersonalFocusQuestionId(personalPerspectiveTarget.question.id)
    setCurrentSection(personalPerspectiveTarget.sectionIndex)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-navy-500" />
        <span className="ml-2 text-navy-500">Chargement du canvas...</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8" role="alert">
        <h1 className="mb-2 font-serif text-2xl font-bold text-navy-900">Canvas indisponible</h1>
        <p className="mb-5 text-sm leading-relaxed text-navy-600">Les réponses partagées et personnelles n’ont pas pu être chargées. Réessayez avant de modifier le Canvas; nous ne pouvons pas confirmer l’état des réponses de votre famille pour le moment.</p>
        <button type="button" onClick={() => void loadAnswers()} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-50">
          Réessayer
        </button>
      </section>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mb-1">
            Canvas Familial
          </h1>
          <p className="text-navy-500 text-sm">
            {canEditFamily
              ? 'Consultez les réponses de la famille et ajoutez votre point de vue sans remplacer celui des autres.'
              : 'Consultez les réponses partagées et ajoutez votre point de vue personnel sans modifier les réponses communes.'}
          </p>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-navy-500">
            Le statut de discussion reste un signalement familial saisi par une personne; il ne vérifie pas l’avis de chaque proche. Les points de vue personnels ci-dessous sont enregistrés séparément et attribués à leur auteur.
          </p>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-navy-500">
            Vous pouvez aussi enregistrer votre propre point de vue. Les réponses personnelles sont visibles par les membres de cet espace familial et restent dans l’espace si vous le quittez. La suppression du compte anonymise votre nom, sans effacer cette contribution. Elles ne sont pas transmises à l’assistant IA.
          </p>
          {canvasParticipants.length > 0 && (
            <details className="group mt-3 max-w-2xl rounded-xl border border-navy-100 bg-navy-50/60 px-3 py-2.5">
              <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded text-xs font-semibold text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                <span>Participation au Canvas · {contributingParticipantCount} sur {canvasParticipants.length} membres ont partagé un point de vue</span>
                <ChevronRight className="transition-transform group-open:rotate-90" size={14} aria-hidden="true" />
              </summary>
              <ul className="mt-2 space-y-1.5 border-t border-navy-100 pt-2" aria-label="Contributions personnelles des membres">
                {canvasParticipants.map((participant) => {
                  const responseCount = responsesByParticipant.get(participant.userId) ?? 0
                  return (
                    <li key={participant.userId} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-navy-700">{participant.userId === user?.id ? 'Vous' : participant.name}</span>
                      <span className={responseCount > 0 ? 'text-navy-600' : 'text-navy-500'}>
                        {responseCount > 0 ? `${responseCount} ${responseCount === 1 ? 'réponse partagée' : 'réponses partagées'}` : 'Aucun point de vue partagé'}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Les réponses personnelles sont facultatives. Une absence de réponse ne signifie pas un accord.</p>
            </details>
          )}
          {canEditFamily && (
            <div className="mt-3 flex max-w-2xl flex-col gap-3 rounded-xl border border-gold-200/70 bg-gold-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-navy-600">
                Invitez un proche à ajouter son point de vue sans remplacer la réponse partagée. Sa participation reste facultative.
              </p>
              <Link to="/invitations" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-800 transition-colors hover:border-navy-300 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                <UserPlus size={14} aria-hidden="true" />
                Inviter un proche
              </Link>
            </div>
          )}
        </div>
        {canEditFamily && <button
          onClick={handleSaveAll}
          disabled={saving || saveQueue.length > 0}
          className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-navy-200 px-4 py-2 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-50 disabled:opacity-50 sm:w-auto"
        >
          {saving || saveQueue.length > 0 ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving || saveQueue.length > 0 ? 'Sauvegarde...' : 'Tout sauvegarder'}
        </button>}
      </div>

      {/* Progress */}
      <div className="mb-8">
        {canvasError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {canvasError}
          </div>
        )}
        {responseError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {responseError}
          </div>
        )}
        {responseStatus && <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800" role="status">{responseStatus}</p>}
        <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-medium text-navy-600">
            Section {currentSection + 1} / {sections.length}
          </span>
          <div className="flex items-center gap-3">
            {(saving || saveQueue.length > 0) ? (
              <span className="text-xs text-navy-500" role="status" aria-live="polite">Enregistrement des réponses…</span>
            ) : lastSaved && !canvasError ? (
              <span className="text-xs text-green-600 flex items-center gap-1">
                <CheckCircle2 size={12} />
                Sauvegardé
              </span>
            ) : null}
            <span className="text-right text-xs text-navy-500 sm:text-sm">
              {answeredCount}/{totalQuestions} réponses partagées — {Math.round(progress)}%
              <span className="block text-[11px] sm:inline sm:ml-2">
                {agreedCount} accord{agreedCount === 1 ? '' : 's'} noté{agreedCount === 1 ? '' : 's'} · {discussionCount} point{discussionCount === 1 ? '' : 's'} à discuter
              </span>
            </span>
          </div>
        </div>
        {canSharePersonalPerspective && (
          <section aria-label="Votre point de vue personnel" className="mb-3 rounded-xl border border-gold-200 bg-gradient-to-br from-gold-50 to-white p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy-700">Votre point de vue · facultatif</p>
                <p className="mt-1 text-xs leading-relaxed text-navy-600">
                  {myResponseCount} réponse{myResponseCount === 1 ? '' : 's'} sur {totalQuestions} · elles restent distinctes des réponses partagées
                </p>
                {personalPerspectiveTarget && (
                  <p className="mt-1.5 text-xs leading-relaxed text-navy-700">
                    {personalPerspectiveProgress.isComplete ? 'À relire :' : 'Prochaine question :'}{' '}
                    <span className="font-medium">{personalPerspectiveTarget.question.label}</span>
                  </p>
                )}
              </div>
              {personalPerspectiveTarget && (
                <button
                  type="button"
                  onClick={openPersonalPerspective}
                  aria-label={`${myResponseCount === 0 ? 'Commencer' : personalPerspectiveProgress.isComplete ? 'Relire' : 'Continuer'} votre point de vue : ${personalPerspectiveTarget.question.label}`}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-navy-800 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
                >
                  <MessageSquare size={15} aria-hidden="true" />
                  {myResponseCount === 0 ? 'Commencer' : personalPerspectiveProgress.isComplete ? 'Relire' : 'Continuer'}
                </button>
              )}
            </div>
          </section>
        )}
        <div className="w-full bg-navy-100 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-navy-600 to-navy-500 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 mt-4 overflow-x-auto pb-1">
          {sections.map((s, i) => {
            const Icon = s.icon
            const active = i === currentSection
            const sectionAnswered = s.questions.every((q) => answers[q.id]?.trim())
            return (
              <button
                key={s.id}
                onClick={() => setCurrentSection(i)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-navy-800 text-white'
                    : sectionAnswered
                    ? 'bg-green-50 text-green-700'
                    : 'bg-navy-50 text-navy-500 hover:bg-navy-100'
                }`}
              >
                {sectionAnswered ? <CheckCircle2 size={13} /> : <Icon size={13} />}
                {s.title}
              </button>
            )
          })}
        </div>
      </div>

      {/* Section content */}
      <div className="mb-6 rounded-2xl border border-navy-100/60 bg-white p-4 shadow-sm sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-navy-100 text-navy-600 flex items-center justify-center">
            <section.icon size={20} />
          </div>
          <div>
            <h2 className="font-semibold text-navy-800 text-lg">{section.title}</h2>
            <p className="text-sm text-navy-500">{section.subtitle}</p>
          </div>
        </div>

        <div className="space-y-6">
          {section.questions.map((q) => {
            const answerRecord = answerRecords[q.id]
            const individualResponses = canvasResponses.filter((response) => response.questionId === q.id)
            const myResponse = individualResponses.find((response) => response.respondentUserId === user?.id)
            const responseAnswersDiffer = differingQuestionKeys.has(`${section.id}-${q.id}`)
            const answerMatchesSaved = Boolean(answerRecord && answerRecord.answer === answers[q.id])
            const agreementStatus = answerMatchesSaved ? answerRecord?.agreementStatus || 'not_reviewed' : 'not_reviewed'
            const isAnswerPending = saving || saveQueue.some((item) => item.questionId === q.id)
            const canReview = Boolean(canEditFamily && answerRecord && answers[q.id]?.trim() && answerRecord.answer === answers[q.id] && !isAnswerPending)
            const agreementSaving = agreementSavingId === answerRecord?.id

            return (
              <div key={q.id}>
              <p className="mb-2 text-sm font-medium text-navy-700">{q.label}</p>
              <details
                ref={(element) => { personalDetailsRefs.current[q.id] = element }}
                className="group mb-3 rounded-xl border border-gold-200/80 bg-gold-50/40 p-4"
                aria-label={`Points de vue personnels : ${q.label}`}
              >
                <summary className="flex min-h-9 cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 text-sm font-semibold text-navy-800">
                  <span>{individualResponses.length > 0 ? `Points de vue personnels · ${individualResponses.length}` : canSharePersonalPerspective ? 'Ajouter votre point de vue' : 'Aucun point de vue personnel'}</span>
                  <span className="flex items-center gap-2">
                    {responseAnswersDiffer && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-900">Les réponses diffèrent</span>}
                    <ChevronRight size={15} className="transition-transform group-open:rotate-90" aria-hidden="true" />
                  </span>
                </summary>
                {canSharePersonalPerspective && (
                  <div className="mt-3">
                    <label htmlFor={`personal-response-${q.id}`} className="mb-1.5 block text-xs font-medium text-navy-700">Votre point de vue</label>
                    <textarea
                      ref={(element) => { personalInputRefs.current[q.id] = element }}
                      id={`personal-response-${q.id}`}
                      value={responseDrafts[q.id] ?? ''}
                      maxLength={10000}
                      onChange={(event) => {
                        setResponseStatus('')
                        setResponseDrafts((current) => ({ ...current, [q.id]: event.target.value }))
                      }}
                      placeholder="Ajoutez votre réponse sans remplacer celle d’un autre membre…"
                      rows={3}
                      className="w-full resize-y rounded-lg border border-navy-200 bg-white px-3 py-2.5 text-sm focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
                    />
                    {responseDrafts[q.id]?.trim() && responseDrafts[q.id] !== (myResponse?.answer ?? '') && (
                      <p className="mt-1.5 text-xs text-amber-800" role="status">Cette modification n’est pas encore partagée avec les autres membres.</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={!responseDrafts[q.id]?.trim() || responseDrafts[q.id] === myResponse?.answer || responseSavingId !== null}
                        onClick={() => void saveIndividualResponse(section.id, q.id)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-navy-800 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {responseSavingId === q.id ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                        {responseSavingId === q.id ? 'Enregistrement…' : myResponse ? 'Mettre à jour mon point de vue' : 'Enregistrer mon point de vue'}
                      </button>
                      {myResponse && responseDeleteConfirmId !== q.id && (
                        <button type="button" disabled={responseSavingId !== null} onClick={() => setResponseDeleteConfirmId(q.id)} className="min-h-10 rounded-lg px-3 text-xs font-medium text-navy-500 underline underline-offset-2 hover:text-red-700 disabled:opacity-50">Supprimer ma réponse</button>
                      )}
                      {responseDeleteConfirmId === q.id && (
                        <span className="flex flex-wrap items-center gap-2 text-xs text-navy-600">
                          Confirmer la suppression ?
                          <button type="button" disabled={responseSavingId !== null} onClick={() => { setResponseDeleteConfirmId(null); void deleteIndividualResponse(q.id) }} className="min-h-10 rounded-lg bg-red-700 px-3 font-semibold text-white hover:bg-red-800 disabled:opacity-50">Supprimer</button>
                          <button type="button" onClick={() => setResponseDeleteConfirmId(null)} className="min-h-10 rounded-lg px-2 font-medium underline underline-offset-2">Annuler</button>
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <div className={`${canEditFamily ? 'mt-4 border-t border-gold-200/60 pt-3' : 'mt-3'}`}>
                  <p className="text-xs font-medium text-navy-600">Réponses déjà partagées</p>
                  {individualResponses.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {individualResponses.map((response) => (
                        <li key={response.id} className="rounded-lg border border-gold-100 bg-white px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="text-xs font-semibold text-navy-700">{response.respondentUserId === user?.id ? 'Votre réponse' : response.respondentName}</span>
                            <span className="text-[11px] text-navy-500">Modifiée le {new Date(response.updatedAt).toLocaleDateString('fr-FR')}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-navy-700">{response.answer}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-1 text-xs leading-relaxed text-navy-500">Aucun point de vue personnel n’a encore été partagé pour cette question.</p>}
                </div>
              </details>
              <p id={`shared-answer-label-${q.id}`} className="mb-2 text-sm font-medium text-navy-700">Réponse partagée</p>
              {q.type === 'textarea' && (
                <textarea
                  id={`shared-answer-${q.id}`}
                  aria-labelledby={`shared-answer-label-${q.id}`}
                  value={answers[q.id] || ''}
                  readOnly={!canEditFamily}
                  onChange={(e) => updateAnswer(q.id, e.target.value)}
                  placeholder={q.placeholder}
                  rows={3}
                  className="w-full px-4 py-2.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-400 transition-colors resize-none"
                />
              )}
              {q.type === 'text' && (
                <input
                  id={`shared-answer-${q.id}`}
                  aria-labelledby={`shared-answer-label-${q.id}`}
                  type="text"
                  value={answers[q.id] || ''}
                  readOnly={!canEditFamily}
                  onChange={(e) => updateAnswer(q.id, e.target.value)}
                  placeholder={q.placeholder}
                  className="w-full px-4 py-2.5 border border-navy-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-500/20 focus:border-navy-400 transition-colors"
                />
              )}
              {q.type === 'select' && q.options && (
                <div role="group" aria-labelledby={`shared-answer-label-${q.id}`} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={!canEditFamily}
                      onClick={() => updateAnswer(q.id, opt)}
                      className={`text-left px-3 py-2.5 rounded-lg border text-sm transition-all ${
                        answers[q.id] === opt
                          ? 'border-navy-600 bg-navy-800 text-white'
                          : 'border-navy-200 text-navy-600 hover:border-navy-300 hover:bg-navy-50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
              {q.type === 'scale' && (
                <div role="group" aria-labelledby={`shared-answer-label-${q.id}`} className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!canEditFamily}
                      onClick={() => updateAnswer(q.id, String(n))}
                      className={`min-h-11 w-full rounded-lg border text-sm font-medium transition-all ${
                        answers[q.id] === String(n)
                          ? 'border-navy-600 bg-navy-800 text-white'
                          : 'border-navy-200 text-navy-600 hover:border-navy-300 hover:bg-navy-50'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 rounded-lg border border-navy-100 bg-navy-50/50 p-3" role="group" aria-label={`Suivi de la discussion : ${q.label}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-navy-600">
                    {agreementStatus === 'needs_discussion'
                      ? <MessageSquare size={14} className="text-amber-600" aria-hidden="true" />
                      : <CheckCircle2 size={14} className={agreementStatus === 'agreed' ? 'text-emerald-600' : 'text-navy-500'} aria-hidden="true" />}
                    <span className="font-medium">
                    {!answerMatchesSaved && answerRecord
                      ? 'Réponse modifiée · statut à confirmer'
                      : agreementStatus === 'needs_discussion'
                        ? 'À discuter ensemble'
                        : agreementStatus === 'agreed'
                          ? 'Accord signalé'
                          : 'Discussion à confirmer'}
                    </span>
                    {answerRecord?.agreementActorName && agreementStatus !== 'not_reviewed' && (
                      <span className="text-navy-500">
                        · par {answerRecord.agreementActorName}
                        {answerRecord.agreementAt && `, le ${new Date(answerRecord.agreementAt).toLocaleDateString('fr-FR')}`}
                      </span>
                    )}
                  </div>
                  {answerRecord && (
                    <p className="mt-1 text-[11px] leading-relaxed text-navy-500">
                      {answerMatchesSaved
                        ? `Réponse partagée mise à jour le ${new Date(answerRecord.updatedAt).toLocaleDateString('fr-FR')}${answerRecord.answerActorName ? ` · saisie par ${answerRecord.answerActorName}` : ''}.`
                        : 'Modification de la réponse partagée en attente d’enregistrement.'}
                    </p>
                  )}
                  {agreementSaving && <Loader2 size={14} className="animate-spin text-navy-500" aria-label="Enregistrement du statut" />}
                </div>
                {canEditFamily && <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={agreementStatus === 'needs_discussion'}
                    disabled={!canReview || agreementSaving}
                    onClick={() => void setAgreementStatus(q.id, agreementStatus === 'needs_discussion' ? 'not_reviewed' : 'needs_discussion')}
                    className={`min-h-9 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${agreementStatus === 'needs_discussion' ? 'border-amber-300 bg-amber-100 text-amber-900' : 'border-navy-200 bg-white text-navy-600 hover:bg-navy-100'}`}
                  >
                    {agreementStatus === 'needs_discussion' ? 'Retirer « à discuter »' : 'À discuter'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={agreementStatus === 'agreed'}
                    disabled={!canReview || agreementSaving}
                    onClick={() => void setAgreementStatus(q.id, agreementStatus === 'agreed' ? 'not_reviewed' : 'agreed')}
                    className={`min-h-9 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${agreementStatus === 'agreed' ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-navy-200 bg-white text-navy-600 hover:bg-navy-100'}`}
                  >
                    {agreementStatus === 'agreed' ? 'Retirer le signalement' : 'Signaler un accord'}
                  </button>
                </div>}
                {(!answerRecord || !answerRecord.answer.trim()) && (
                  <p className="mt-2 text-[11px] leading-relaxed text-navy-500">Enregistrez une réponse avant de suivre sa discussion.</p>
                )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setCurrentSection(Math.max(0, currentSection - 1))}
          disabled={currentSection === 0}
          className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-navy-600 border border-navy-200 rounded-lg hover:bg-navy-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={15} />
          Précédent
        </button>
        <button
          onClick={() => {
            if (currentSection < sections.length - 1) {
              setCurrentSection(currentSection + 1)
            } else {
              handleSaveAll()
            }
          }}
          className={`flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium rounded-lg transition-colors ${
            currentSection === sections.length - 1
              ? 'bg-green-600 text-white hover:bg-green-500'
              : 'bg-navy-800 text-white hover:bg-navy-700'
          }`}
        >
          {currentSection === sections.length - 1 ? (
            <>
              <CheckCircle2 size={15} />
              Terminer le canvas
            </>
          ) : (
            <>
              Suivant
              <ChevronRight size={15} />
            </>
          )}
        </button>
      </div>
    </div>
  )
}
