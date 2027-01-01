/**
 * Préparer mon rendez-vous notaire — turns the family dossier into an
 * appointment brief: readiness checks, selected questions, documents to bring,
 * space to record notary answers, and a printable / PDF sheet.
 *
 * Appointment notes are kept in this browser, scoped to the user and family.
 * Route: /rendez-vous-notaire (authenticated)
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  Info,
  Loader2,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react'
import { exportApi, type DossierExport } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { analytics } from '../lib/analytics'
import { fmtEUR } from '../lib/tax-engine'
import {
  APPOINTMENT_GOALS,
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_STATUS_LABELS,
  MAX_CUSTOM_QUESTION_LENGTH,
  QUESTION_CATEGORY_LABELS,
  READINESS_STATUS_LABELS,
  buildNotaryBrief,
  createDefaultAppointmentState,
  formatLongDate,
  getAppointmentReadiness,
  getSuggestedNotaryQuestions,
  parseNotaryAppointmentState,
  type AppointmentGoal,
  type NotaryAppointmentState,
  type ReadinessStatus,
} from '../lib/notary-appointment'
import { buildNotaryBriefPdf } from '../lib/notary-appointment-pdf'

const INPUT_CLASS =
  'mt-1 min-h-11 w-full rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20'
const TEXTAREA_CLASS =
  'mt-1 w-full resize-y rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-sm text-navy-900 placeholder:text-navy-400 focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20'
const LABEL_CLASS = 'block text-sm font-medium text-navy-800'

const MAX_CUSTOM_QUESTIONS = 15

const READINESS_STYLES: Record<ReadinessStatus, { container: string; badge: string; sheet: string; icon: typeof CheckCircle2 }> = {
  ready: {
    container: 'border-emerald-200 bg-emerald-50/60',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    sheet: 'border-emerald-200 bg-emerald-50/60 text-emerald-950',
    icon: CheckCircle2,
  },
  attention: {
    container: 'border-amber-300 bg-amber-50/70',
    badge: 'border-amber-300 bg-amber-50 text-amber-900',
    sheet: 'border-amber-300 bg-amber-50/70 text-amber-950',
    icon: AlertTriangle,
  },
  missing: {
    container: 'border-navy-200 bg-paper-50',
    badge: 'border-navy-200 bg-white text-navy-600',
    sheet: 'border-navy-200 bg-paper-50 text-navy-800',
    icon: AlertCircle,
  },
}

function getAppointmentStorageKey(userId: string | undefined, familyId: string): string {
  return `transmission_notary_appointment_v1:${userId ?? 'anon'}:${familyId}`
}

interface StepHeadingProps {
  step: string
  id: string
  title: string
  description: string
}

function StepHeading({ step, id, title, description }: StepHeadingProps) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 font-serif text-sm font-semibold text-paper-50" aria-hidden="true">
        {step}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="font-serif text-xl font-semibold tracking-[-0.01em] text-navy-950 sm:text-2xl">
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-navy-600">{description}</p>
      </div>
    </div>
  )
}

function NotaryPageTitle({ className }: { className: string }) {
  return <h1 className={className}>Préparer mon rendez-vous notaire</h1>
}

export default function NotaryAppointment() {
  const { user } = useAuth()
  const [preview, setPreview] = useState<DossierExport | null>(null)
  const [appointment, setAppointment] = useState<NotaryAppointmentState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [storageState, setStorageState] = useState<'idle' | 'saved' | 'unavailable'>('idle')
  const [savedAt, setSavedAt] = useState('')
  const [newQuestion, setNewQuestion] = useState('')
  const [questionError, setQuestionError] = useState('')
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const openedTracked = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await exportApi.getDossier()
      setPreview(data)
      const storageKey = getAppointmentStorageKey(user?.id, data.family.id)
      let stored: NotaryAppointmentState | null = null
      try {
        const raw = localStorage.getItem(storageKey)
        stored = raw ? parseNotaryAppointmentState(raw) : null
      } catch {
        setStorageState('unavailable')
      }
      setAppointment(stored ?? createDefaultAppointmentState(data))
      if (!openedTracked.current) {
        openedTracked.current = true
        analytics.notaryAppointmentOpened({ mode: stored ? 'resumed' : 'new' })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger votre dossier pour préparer le rendez-vous.')
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    void load()
  }, [load])

  const storageKey = useMemo(
    () => (preview ? getAppointmentStorageKey(user?.id, preview.family.id) : null),
    [preview, user?.id],
  )

  useEffect(() => {
    if (!appointment || !storageKey) return
    try {
      const updatedAt = new Date().toISOString()
      localStorage.setItem(storageKey, JSON.stringify({ ...appointment, updatedAt }))
      setStorageState('saved')
      setSavedAt(updatedAt)
    } catch {
      setStorageState('unavailable')
    }
  }, [appointment, storageKey])

  const suggestions = useMemo(() => (preview ? getSuggestedNotaryQuestions(preview) : []), [preview])
  const readiness = useMemo(() => (preview ? getAppointmentReadiness(preview) : []), [preview])
  const brief = useMemo(
    () => (preview && appointment ? buildNotaryBrief(preview, appointment) : null),
    [preview, appointment],
  )

  if (loading) {
    return (
      <div className="lf-paper flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-navy-600" aria-hidden="true" />
          <p className="text-sm text-navy-600">Chargement de votre dossier pour préparer le rendez-vous…</p>
        </div>
      </div>
    )
  }

  if (error || !preview || !appointment || !brief) {
    const referenceMissing = /référence/i.test(error)
    return (
      <div className="lf-paper min-h-[60vh]">
        <div className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm" role="alert">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-700" aria-hidden="true" />
          <NotaryPageTitle className="font-serif text-2xl font-semibold text-navy-950" />
          <p className="mt-2 text-sm leading-relaxed text-red-700">
            {error || 'Impossible de charger votre dossier pour le moment.'}
          </p>
          {referenceMissing && (
            <p className="mt-2 text-sm leading-relaxed text-navy-600">
              La fiche de rendez-vous s’appuie sur la personne de référence de votre arbre familial. Configurez-la puis revenez sur cette page.
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {referenceMissing && (
              <Link to="/arbre-familial" className="lf-btn lf-btn-primary min-h-11 px-5 text-sm">
                Configurer l’arbre familial
              </Link>
            )}
            <button
              type="button"
              onClick={() => void load()}
              className="lf-btn lf-btn-ink min-h-11 px-5 text-sm"
            >
              Réessayer
            </button>
          </div>
        </div>
      </div>
    )
  }

  const updateAppointment = (updater: (current: NotaryAppointmentState) => NotaryAppointmentState) => {
    setAppointment((current) => (current ? updater(current) : current))
  }

  const toggleQuestion = (id: string) => {
    updateAppointment((current) => ({
      ...current,
      selectedQuestionIds: current.selectedQuestionIds.includes(id)
        ? current.selectedQuestionIds.filter((questionId) => questionId !== id)
        : [...current.selectedQuestionIds, id],
    }))
  }

  const toggleDocument = (id: string) => {
    updateAppointment((current) => ({
      ...current,
      documentsToBringIds: current.documentsToBringIds.includes(id)
        ? current.documentsToBringIds.filter((documentId) => documentId !== id)
        : [...current.documentsToBringIds, id],
    }))
  }

  const toggleVoiced = (id: string) => {
    updateAppointment((current) => ({
      ...current,
      voicedQuestionIds: current.voicedQuestionIds.includes(id)
        ? current.voicedQuestionIds.filter((questionId) => questionId !== id)
        : [...current.voicedQuestionIds, id],
    }))
  }

  const setQuestionNote = (id: string, value: string) => {
    updateAppointment((current) => ({
      ...current,
      questionNotes: { ...current.questionNotes, [id]: value },
    }))
  }

  const handleAddQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = newQuestion.replace(/\s+/g, ' ').trim()
    if (!text) {
      setQuestionError('Écrivez votre question avant de l’ajouter.')
      return
    }
    if (text.length > MAX_CUSTOM_QUESTION_LENGTH) {
      setQuestionError(`La question est trop longue (${MAX_CUSTOM_QUESTION_LENGTH} caractères maximum).`)
      return
    }
    if (appointment.customQuestions.length >= MAX_CUSTOM_QUESTIONS) {
      setQuestionError(`Vous pouvez ajouter jusqu’à ${MAX_CUSTOM_QUESTIONS} questions personnelles.`)
      return
    }
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    updateAppointment((current) => ({
      ...current,
      customQuestions: [...current.customQuestions, { id, text }],
    }))
    setNewQuestion('')
    setQuestionError('')
  }

  const removeCustomQuestion = (id: string) => {
    updateAppointment((current) => {
      const questionNotes = { ...current.questionNotes }
      delete questionNotes[id]
      return {
        ...current,
        customQuestions: current.customQuestions.filter((question) => question.id !== id),
        voicedQuestionIds: current.voicedQuestionIds.filter((questionId) => questionId !== id),
        questionNotes,
      }
    })
  }

  const handleExportPdf = async () => {
    if (generatingPdf) return
    setGeneratingPdf(true)
    setPdfError('')
    try {
      const { jsPDF } = await import('jspdf')
      buildNotaryBriefPdf(jsPDF, brief)
      analytics.notaryAppointmentExported({
        format: 'pdf',
        questionCount: brief.stats.questionCount,
        documentCount: brief.stats.documentCount,
      })
    } catch {
      setPdfError('Le PDF n’a pas pu être généré. Réessayez ou utilisez l’impression.')
    } finally {
      setGeneratingPdf(false)
    }
  }

  const handlePrint = () => {
    analytics.notaryAppointmentExported({
      format: 'print',
      questionCount: brief.stats.questionCount,
      documentCount: brief.stats.documentCount,
    })
    window.print()
  }

  const trackedDocuments = preview.documents.items.filter((document) => document.status !== 'non_concerne')
  const selectedSuggestedCount = suggestions.filter((question) => appointment.selectedQuestionIds.includes(question.id)).length
  const selectedQuestionCount = selectedSuggestedCount + appointment.customQuestions.length
  const savedTime = savedAt
    ? new Date(savedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : ''
  const watchItems = brief.readiness.filter((item) => item.status !== 'ready')
  const generatedLabel = formatLongDate(brief.generatedAt.slice(0, 10))

  return (
    <div className="lf-paper min-h-screen space-y-6">
      {/* Hero */}
      <header className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-700">
              <CalendarClock size={14} aria-hidden="true" />
              Rendez-vous notaire
            </p>
            <NotaryPageTitle className="font-serif text-3xl font-semibold leading-tight tracking-[-0.02em] text-navy-950 sm:text-4xl" />
            <p className="mt-3 text-sm leading-relaxed text-navy-600 sm:text-[15px]">
              Transformez votre dossier en ordre du jour clair : ce que vous voulez clarifier, les questions à poser,
              les documents à apporter et la place pour noter les réponses pendant le rendez-vous.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Link to="/dossier" className="lf-btn lf-btn-outline-ink min-h-11 px-4 text-sm">
              <ArrowLeft size={15} aria-hidden="true" />
              Dossier notaire
            </Link>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={generatingPdf}
              className="lf-btn lf-btn-primary min-h-11 px-4 text-sm disabled:cursor-wait disabled:opacity-70"
            >
              {generatingPdf
                ? <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                : <Download size={16} aria-hidden="true" />}
              {generatingPdf ? 'Génération…' : 'Exporter en PDF'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="lf-btn lf-btn-outline-ink min-h-11 px-4 text-sm"
            >
              <Printer size={16} aria-hidden="true" />
              Imprimer
            </button>
          </div>
        </div>

        {pdfError && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            {pdfError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-4">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-navy-600">
            <span><strong className="font-semibold text-navy-900">{brief.stats.questionCount}</strong> question{brief.stats.questionCount === 1 ? '' : 's'}</span>
            <span><strong className="font-semibold text-navy-900">{brief.stats.documentCount}</strong> document{brief.stats.documentCount === 1 ? '' : 's'}</span>
            <span><strong className="font-semibold text-navy-900">{brief.stats.readyCount} / {brief.stats.readinessCount}</strong> repères prêts</span>
          </div>
          <p role="status" aria-live="polite" className="text-xs text-navy-500">
            {storageState === 'unavailable'
              ? 'L’enregistrement local n’est pas disponible : votre préparation reste dans cet onglet.'
              : storageState === 'saved'
                ? `Conservé dans ce navigateur${savedTime ? ` · dernière sauvegarde à ${savedTime}` : ''}.`
                : 'Préparation en cours de chargement.'}
          </p>
        </div>
      </header>

      {/* 1 — Setup */}
      <section className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="appointment-setup-heading">
        <StepHeading
          step="1"
          id="appointment-setup-heading"
          title="Cadrer le rendez-vous"
          description="Notez les informations pratiques et l’objectif principal pour que la fiche soit directement utile le jour venu."
        />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="appointment-date" className={LABEL_CLASS}>Date du rendez-vous</label>
            <input
              id="appointment-date"
              type="date"
              value={appointment.date}
              onChange={(event) => updateAppointment((current) => ({ ...current, date: event.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="appointment-time" className={LABEL_CLASS}>Heure</label>
            <input
              id="appointment-time"
              type="time"
              value={appointment.time}
              onChange={(event) => updateAppointment((current) => ({ ...current, time: event.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="appointment-notary" className={LABEL_CLASS}>Nom du notaire</label>
            <input
              id="appointment-notary"
              type="text"
              maxLength={120}
              value={appointment.notaryName}
              onChange={(event) => updateAppointment((current) => ({ ...current, notaryName: event.target.value }))}
              placeholder="Ex : Me Durand"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="appointment-place" className={LABEL_CLASS}>Étude ou lieu</label>
            <input
              id="appointment-place"
              type="text"
              maxLength={160}
              value={appointment.place}
              onChange={(event) => updateAppointment((current) => ({ ...current, place: event.target.value }))}
              placeholder="Ex : 12 rue des Arts, Lyon"
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="appointment-participants" className={LABEL_CLASS}>Personnes présentes</label>
            <input
              id="appointment-participants"
              type="text"
              maxLength={200}
              value={appointment.participants}
              onChange={(event) => updateAppointment((current) => ({ ...current, participants: event.target.value }))}
              placeholder="Ex : Camille, Claire"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className={LABEL_CLASS}>Objectif principal</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {APPOINTMENT_GOALS.map((goal) => {
              const active = appointment.goal === goal.id
              return (
                <label
                  key={goal.id}
                  className={`flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? 'border-navy-700 bg-navy-50 font-medium text-navy-950'
                      : 'border-navy-100 bg-paper-50 text-navy-700 hover:border-navy-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="appointment-goal"
                    value={goal.id}
                    checked={active}
                    onChange={() => updateAppointment((current) => ({ ...current, goal: goal.id as AppointmentGoal }))}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-navy-700"
                  />
                  <span>{goal.label}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        {appointment.goal === 'autre' && (
          <div className="mt-3">
            <label htmlFor="appointment-custom-goal" className={LABEL_CLASS}>Précisez votre objectif</label>
            <input
              id="appointment-custom-goal"
              type="text"
              maxLength={200}
              value={appointment.customGoal}
              onChange={(event) => updateAppointment((current) => ({ ...current, customGoal: event.target.value }))}
              placeholder="Ex : clarifier la maison de famille"
              className={INPUT_CLASS}
            />
          </div>
        )}

        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-navy-500">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          Ces informations et vos notes restent conservées dans ce navigateur, sur cet appareil. Le Dossier Notaire reste la source de vérité pour les données familiales.
        </p>
      </section>

      {/* 2 — Readiness */}
      <section className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="appointment-readiness-heading">
        <StepHeading
          step="2"
          id="appointment-readiness-heading"
          title="Vérifier ce qui est prêt"
          description="Un aperçu de ce que votre dossier contient déjà — et des points à compléter avant le rendez-vous."
        />
        <p className="mt-4 text-sm text-navy-600">
          <strong className="font-semibold text-navy-950">{brief.stats.readyCount} élément{brief.stats.readyCount === 1 ? '' : 's'} prêt{brief.stats.readyCount === 1 ? '' : 's'} sur {brief.stats.readinessCount}.</strong>{' '}
          Ces repères ne valident pas votre situation juridique.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {readiness.map((item) => {
            const style = READINESS_STYLES[item.status]
            const Icon = style.icon
            return (
              <li key={item.id} className={`rounded-xl border p-4 ${style.container}`}>
                <div className="flex items-start gap-3">
                  <Icon size={17} className="mt-0.5 shrink-0 text-navy-700" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-navy-950">{item.label}</h3>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}>
                        {READINESS_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-navy-700">{item.detail}</p>
                    <Link
                      to={item.to}
                      className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-navy-800 underline underline-offset-2 hover:text-navy-950"
                    >
                      {item.actionLabel}
                    </Link>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {/* 3 — Questions */}
      <section className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="appointment-questions-heading">
        <StepHeading
          step="3"
          id="appointment-questions-heading"
          title="Choisir les questions à poser"
          description="Questions proposées à partir de votre dossier. Cochez celles que vous voulez aborder et ajoutez les vôtres."
        />
        <p className="mt-4 text-xs text-navy-500">
          {selectedQuestionCount} question{selectedQuestionCount === 1 ? '' : 's'} retenue{selectedQuestionCount === 1 ? '' : 's'} pour la fiche.
        </p>
        <ul className="mt-3 space-y-2">
          {suggestions.map((question) => {
            const checked = appointment.selectedQuestionIds.includes(question.id)
            return (
              <li
                key={question.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  checked ? 'border-navy-300 bg-paper-50' : 'border-navy-100 bg-white'
                }`}
              >
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleQuestion(question.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-navy-700"
                  />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-gold-700">
                      {QUESTION_CATEGORY_LABELS[question.category]}
                    </span>
                    <span className="mt-0.5 block text-sm font-medium leading-relaxed text-navy-900">{question.text}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-navy-500">{question.reason}</span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>

        {appointment.customQuestions.length > 0 && (
          <div className="mt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">Vos questions personnelles</h3>
            <ul className="mt-2 space-y-2">
              {appointment.customQuestions.map((question) => (
                <li key={question.id} className="flex items-start justify-between gap-3 rounded-xl border border-gold-200 bg-gold-50/40 px-3.5 py-3">
                  <p className="text-sm font-medium leading-relaxed text-navy-900">{question.text}</p>
                  <button
                    type="button"
                    onClick={() => removeCustomQuestion(question.id)}
                    aria-label={`Supprimer la question « ${question.text} »`}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-white hover:text-red-700"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleAddQuestion} className="mt-5 rounded-xl border border-navy-200/70 bg-paper-50 p-4">
          <label htmlFor="new-question" className={LABEL_CLASS}>Ajouter une question personnelle</label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="new-question"
              type="text"
              maxLength={MAX_CUSTOM_QUESTION_LENGTH}
              value={newQuestion}
              onChange={(event) => {
                setNewQuestion(event.target.value)
                if (questionError) setQuestionError('')
              }}
              placeholder="Ex : quel est l’impact de la vente de la maison ?"
              className={`${INPUT_CLASS} mt-0 min-w-0 flex-1`}
            />
            <button type="submit" className="lf-btn lf-btn-ink min-h-11 shrink-0 px-4 text-sm">
              <Plus size={15} aria-hidden="true" />
              Ajouter
            </button>
          </div>
          <p className="mt-2 text-xs text-navy-500">
            La question est ajoutée directement à la fiche. {Math.max(0, MAX_CUSTOM_QUESTIONS - appointment.customQuestions.length)} ajout{MAX_CUSTOM_QUESTIONS - appointment.customQuestions.length === 1 ? '' : 's'} possible{MAX_CUSTOM_QUESTIONS - appointment.customQuestions.length === 1 ? '' : 's'}.
          </p>
          {questionError && <p role="alert" className="mt-2 text-xs text-red-700">{questionError}</p>}
        </form>
      </section>

      {/* 4 — Documents */}
      <section className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="appointment-documents-heading">
        <StepHeading
          step="4"
          id="appointment-documents-heading"
          title="Préparer les documents à apporter"
          description="Cochez les pièces à emporter ou à demander au notaire. Elles seront reprises sur votre fiche."
        />
        {trackedDocuments.length === 0 ? (
          <p className="mt-4 rounded-xl border border-navy-100 bg-paper-50 px-4 py-3 text-sm text-navy-600">
            Aucune pièce suivie dans votre espace.{' '}
            <Link to="/documents" className="font-medium text-navy-800 underline underline-offset-2 hover:text-navy-950">
              Ajouter vos documents
            </Link>
          </p>
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {trackedDocuments.map((document) => {
              const checked = appointment.documentsToBringIds.includes(document.id)
              const statusLabel = DOCUMENT_STATUS_LABELS[document.status] ?? document.status
              const ready = document.status === 'obtenu'
              return (
                <li key={document.id}>
                  <label
                    className={`flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                      checked ? 'border-navy-300 bg-paper-50' : 'border-navy-100 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDocument(document.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-navy-700"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug text-navy-900">{document.name}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-navy-500">
                        <span>{DOCUMENT_CATEGORY_LABELS[document.category] ?? document.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={ready ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-800'}>
                          {statusLabel}
                        </span>
                      </span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-3 text-xs leading-relaxed text-navy-500">
          Les pièces cochées sont reprises dans la fiche. Prévoyez aussi une pièce d’identité, le livret de famille et le contrat de mariage ou PACS.
        </p>
      </section>

      {/* 5 — During meeting */}
      <section className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8 lf-no-print" aria-labelledby="appointment-notes-heading">
        <StepHeading
          step="5"
          id="appointment-notes-heading"
          title="Pendant le rendez-vous"
          description="Cochez les questions posées, notez les réponses du notaire et consignez les décisions et prochaines étapes."
        />
        {brief.questions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-navy-100 bg-paper-50 px-4 py-3 text-sm text-navy-600">
            Sélectionnez au moins une question à l’étape 3 pour préparer vos notes de rendez-vous.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {brief.questions.map((question, index) => {
              const asked = appointment.voicedQuestionIds.includes(question.id)
              return (
                <article key={question.id} className="rounded-xl border border-navy-100 bg-paper-50 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold tabular-nums text-paper-50" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-relaxed text-navy-900">{question.text}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <label htmlFor={`asked-${question.id}`} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-navy-700">
                          <input
                            id={`asked-${question.id}`}
                            type="checkbox"
                            checked={asked}
                            onChange={() => toggleVoiced(question.id)}
                            className="h-4 w-4 accent-navy-700"
                          />
                          Question posée
                        </label>
                        {question.custom && (
                          <span className="rounded-full border border-gold-200 bg-gold-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold-800">
                            Personnelle
                          </span>
                        )}
                      </div>
                      <label htmlFor={`notes-${question.id}`} className="mt-1 block text-xs font-medium text-navy-700">
                        Réponse / notes du notaire
                      </label>
                      <textarea
                        id={`notes-${question.id}`}
                        rows={2}
                        value={appointment.questionNotes[question.id] ?? ''}
                        onChange={(event) => setQuestionNote(question.id, event.target.value)}
                        placeholder="Points confirmés, questions à creuser, documents à fournir…"
                        className={TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="appointment-decisions" className={LABEL_CLASS}>Décisions et points validés</label>
            <textarea
              id="appointment-decisions"
              rows={3}
              value={appointment.decisions}
              onChange={(event) => updateAppointment((current) => ({ ...current, decisions: event.target.value }))}
              placeholder="Ce que le notaire confirme, les options écartées, les pièces à revoir…"
              className={TEXTAREA_CLASS}
            />
          </div>
          <div>
            <label htmlFor="appointment-next-steps" className={LABEL_CLASS}>Prochaines étapes</label>
            <textarea
              id="appointment-next-steps"
              rows={3}
              value={appointment.nextSteps}
              onChange={(event) => updateAppointment((current) => ({ ...current, nextSteps: event.target.value }))}
              placeholder="Qui fait quoi, quels documents transmettre, quel délai…"
              className={TEXTAREA_CLASS}
            />
          </div>
          <div>
            <label htmlFor="appointment-next-date" className={LABEL_CLASS}>Date du prochain rendez-vous</label>
            <input
              id="appointment-next-date"
              type="date"
              value={appointment.nextAppointmentDate}
              onChange={(event) => updateAppointment((current) => ({ ...current, nextAppointmentDate: event.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </section>

      {/* 6 — Printable sheet */}
      <section
        id="fiche-rendez-vous"
        aria-labelledby="notary-sheet-heading"
        className="rounded-2xl border border-navy-200/60 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-navy-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-700">À emporter</p>
            <h2 id="notary-sheet-heading" className="mt-1 font-serif text-2xl font-semibold tracking-[-0.01em] text-navy-950 sm:text-3xl">
              Fiche de rendez-vous
            </h2>
            <p className="mt-1 text-sm text-navy-600">{brief.familyName}</p>
          </div>
          <div className="text-xs text-navy-500 sm:text-right">
            <p className="font-medium text-navy-700">Document préparatoire</p>
            {generatedLabel && <p>Édité le {generatedLabel}</p>}
            <p>{brief.stats.questionCount} question{brief.stats.questionCount === 1 ? '' : 's'} · {brief.stats.documentCount} document{brief.stats.documentCount === 1 ? '' : 's'}</p>
          </div>
        </div>

        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-navy-100 bg-paper-50 p-3">
            <dt className="text-[11px] uppercase tracking-wide text-navy-500">Date et heure</dt>
            <dd className="mt-1 text-sm font-semibold text-navy-950">
              {brief.dateLabel
                ? `${brief.dateLabel}${brief.timeLabel ? ` à ${brief.timeLabel}` : ''}`
                : brief.timeLabel
                  ? `${brief.timeLabel} (date à compléter)`
                  : 'À compléter'}
            </dd>
          </div>
          <div className="rounded-xl border border-navy-100 bg-paper-50 p-3">
            <dt className="text-[11px] uppercase tracking-wide text-navy-500">Notaire</dt>
            <dd className="mt-1 text-sm font-semibold text-navy-950">{brief.notaryName || 'À compléter'}</dd>
          </div>
          <div className="rounded-xl border border-navy-100 bg-paper-50 p-3">
            <dt className="text-[11px] uppercase tracking-wide text-navy-500">Étude ou lieu</dt>
            <dd className="mt-1 text-sm font-semibold text-navy-950">{brief.place || 'À compléter'}</dd>
          </div>
          <div className="rounded-xl border border-navy-100 bg-paper-50 p-3">
            <dt className="text-[11px] uppercase tracking-wide text-navy-500">Personnes présentes</dt>
            <dd className="mt-1 text-sm font-semibold text-navy-950">{brief.participants || 'À compléter'}</dd>
          </div>
          <div className="rounded-xl border border-navy-100 bg-paper-50 p-3 sm:col-span-2">
            <dt className="text-[11px] uppercase tracking-wide text-navy-500">Objectif principal</dt>
            <dd className="mt-1 text-sm font-semibold text-navy-950">{brief.goalLabel}</dd>
          </div>
        </dl>

        {watchItems.length > 0 && (
          <div className="mt-6">
            <h3 className="font-serif text-lg font-semibold text-navy-950">Points de vigilance</h3>
            <ul className="mt-2 space-y-2">
              {watchItems.map((item) => (
                <li key={item.id} className={`rounded-lg border px-3 py-2 text-sm ${READINESS_STYLES[item.status].sheet}`}>
                  <strong className="font-semibold">{item.label} · {READINESS_STATUS_LABELS[item.status]}</strong>
                  <span className="mt-0.5 block text-xs leading-relaxed">{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="font-serif text-lg font-semibold text-navy-950">Famille</h3>
            <p className="mt-2 text-sm text-navy-700">
              Personne de référence : <strong className="font-semibold text-navy-950">{brief.familyReference}</strong>
            </p>
            {brief.familyMembers.length === 0 ? (
              <p className="mt-2 text-sm italic text-navy-500">Aucune personne enregistrée dans l’arbre familial.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm text-navy-700">
                {brief.familyMembers.map((member, index) => (
                  <li key={`${member.name}-${index}`} className="flex items-baseline justify-between gap-3 border-b border-navy-50 pb-1.5">
                    <span>{member.name}</span>
                    <span className="text-xs text-navy-500">{member.relationshipLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="font-serif text-lg font-semibold text-navy-950">Patrimoine</h3>
            <p className="mt-2 text-sm text-navy-700">
              Patrimoine net : <strong className="font-semibold tabular-nums text-navy-950">{fmtEUR(brief.patrimoine.total)}</strong>
            </p>
            <p className="text-xs text-navy-500">
              Actif {fmtEUR(brief.patrimoine.totalActif)} − passif {fmtEUR(brief.patrimoine.totalPassif)}
            </p>
            {brief.patrimoine.assets.length === 0 ? (
              <p className="mt-2 text-sm italic text-navy-500">Aucun bien inventorié.</p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm">
                {brief.patrimoine.assets.map((asset, index) => (
                  <li key={`${asset.name}-${index}`} className="flex items-baseline justify-between gap-3 border-b border-navy-50 pb-1.5">
                    <span className="min-w-0 text-navy-700">
                      <span className="mr-1.5 text-[11px] uppercase tracking-wide text-navy-500">{asset.categoryLabel}</span>
                      {asset.name}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-navy-900">
                      {asset.isDebt ? `− ${fmtEUR(asset.value)}` : fmtEUR(asset.value)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-serif text-lg font-semibold text-navy-950">Questions à poser</h3>
          {brief.questions.length === 0 ? (
            <p className="mt-2 text-sm italic text-navy-500">Aucune question sélectionnée.</p>
          ) : (
            <ol className="mt-3 space-y-4">
              {brief.questions.map((question, index) => (
                <li key={question.id} className="border-l-2 border-gold-300 pl-4">
                  <div className="flex items-start gap-2">
                    <span className="text-sm font-semibold tabular-nums text-gold-700">{index + 1}.</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-relaxed text-navy-900">
                        {question.text}
                        {question.asked && (
                          <span className="ml-2 inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                            Posée
                          </span>
                        )}
                      </p>
                      {question.notes && (
                        <div className="mt-2 rounded-lg bg-paper-50 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-navy-500">Réponse / notes</p>
                          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-700">{question.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="mt-6">
          <h3 className="font-serif text-lg font-semibold text-navy-950">Documents à apporter</h3>
          {brief.documents.length === 0 ? (
            <p className="mt-2 text-sm italic text-navy-500">Aucun document sélectionné dans l’application.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {brief.documents.map((document) => (
                <li key={document.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-navy-50 pb-1.5">
                  <span className="text-navy-900">
                    {document.name}
                    <span className="ml-1.5 text-xs text-navy-500">· {document.categoryLabel}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      document.ready ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'
                    }`}
                  >
                    {document.statusLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {brief.stats.pendingDocumentCount > 0 && (
            <p className="mt-2 text-xs text-amber-900">
              {brief.stats.pendingDocumentCount} pièce{brief.stats.pendingDocumentCount === 1 ? '' : 's'} rest{brief.stats.pendingDocumentCount === 1 ? 'e' : 'ent'} à réunir ou à demander.
            </p>
          )}
          <p className="mt-2 text-xs text-navy-500">
            Dans tous les cas : pièce d’identité, livret de famille et contrat de mariage ou PACS.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-navy-100 bg-paper-50 p-4">
          <h3 className="font-serif text-lg font-semibold text-navy-950">Décisions et prochaines étapes</h3>
          {!brief.decisions && !brief.nextSteps && !brief.nextAppointmentLabel ? (
            <p className="mt-2 text-sm italic text-navy-500">À compléter pendant ou après le rendez-vous.</p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {brief.decisions && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">Décisions et points validés</h4>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-800">{brief.decisions}</p>
                </div>
              )}
              {brief.nextSteps && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-navy-500">Prochaines étapes</h4>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-800">{brief.nextSteps}</p>
                </div>
              )}
              {brief.nextAppointmentLabel && (
                <p className="text-sm text-navy-800 sm:col-span-2">
                  <strong className="font-semibold">Prochain rendez-vous :</strong> {brief.nextAppointmentLabel}
                </p>
              )}
            </div>
          )}
        </div>

        <footer className="mt-6 border-t border-navy-100 pt-4 text-xs leading-relaxed text-navy-500">
          <p>{brief.disclaimer}</p>
        </footer>
      </section>
    </div>
  )
}
