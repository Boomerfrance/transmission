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
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { assets as assetsApi, canvas as canvasApi, documents as docsApi, checklist as checklistApi, family as familyApi, activity as activityApi, type FamilyActivityEvent } from '../lib/api'
import { getDashboardJourney } from '../lib/dashboard-journey'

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
    desc: 'Posez vos intentions et ouvrez la discussion.',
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
]

// Total number of canvas questions across all sections
const TOTAL_CANVAS_QUESTIONS = 15

export default function Dashboard() {
  const { user } = useAuth()
  const [assetCount, setAssetCount] = useState(0)
  const [familyCount, setFamilyCount] = useState(0)
  const [canvasAnswered, setCanvasAnswered] = useState(0)
  const [docsObtained, setDocsObtained] = useState(0)
  const [docsTotal, setDocsTotal] = useState(0)
  const [checkDone, setCheckDone] = useState(0)
  const [checkTotal, setCheckTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [activity, setActivity] = useState<FamilyActivityEvent[]>([])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const [assetList, canvasList, docsList, checkList, familyList, activityList] = await Promise.all([
        assetsApi.list(),
        canvasApi.list(),
        docsApi.list(),
        checklistApi.list(),
        familyApi.listMembers(),
        activityApi.list(),
      ])
      const answeredCanvas = canvasList.filter((answer) => answer.answer.trim().length > 0)
      setAssetCount(assetList.length)
      setFamilyCount(familyList.length)
      setCanvasAnswered(answeredCanvas.length)
      setDocsObtained(docsList.filter((document) => document.status === 'obtenu').length)
      setDocsTotal(docsList.length)
      setCheckDone(checkList.filter((item) => item.isCompleted).length)
      setCheckTotal(checkList.length)
      setActivity(activityList)
      setLoadError(false)

    } catch {
      // Do not turn unavailable data into empty states or show new-user onboarding.
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const journey = getDashboardJourney({
    familyCount,
    assetCount,
    canvasAnswered,
    canvasTotal: TOTAL_CANVAS_QUESTIONS,
    docsObtained,
    docsTotal,
    checklistDone: checkDone,
    checklistTotal: checkTotal,
  })

  const firstName = user?.name?.split(' ')[0] || 'Bonjour'

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8" role="alert">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertCircle size={22} />
        </div>
        <p className="mb-1 text-sm font-medium text-amber-800">Tableau de bord indisponible</p>
        <h1 className="mb-3 font-serif text-2xl font-bold text-navy-900">Vos données n’ont pas pu être chargées.</h1>
        <p className="mb-6 max-w-xl text-sm leading-relaxed text-navy-600">
          Le service n’a pas répondu à toutes les demandes. Nous ne pouvons pas confirmer l’état de votre espace pour le moment.
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 disabled:cursor-wait disabled:opacity-70"
        >
          {loading ? 'Nouvelle tentative…' : 'Réessayer'}
        </button>
      </section>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mb-2">
          Bonjour, {firstName} 👋
        </h1>
        <p className="text-navy-500">
          Voici l'avancement de la préparation de votre transmission patrimoniale.
        </p>
      </div>

      {/* Guided next step and observable preparation progress */}
      {loading ? (
        <div className="mb-8 rounded-2xl border border-navy-100 bg-white p-6 text-sm text-navy-500" role="status">
          Chargement de votre prochaine étape…
        </div>
      ) : (
        <section className="relative mb-8 overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 p-6 text-white shadow-sm sm:p-8" aria-labelledby="next-step-title">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full border border-white/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full border border-gold-300/10" aria-hidden="true" />
          <div className="relative grid gap-8 md:grid-cols-[minmax(0,1.35fr)_minmax(240px,0.65fr)] md:items-end">
            <div>
              <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-gold-300">
                <Sparkles size={15} /> Votre prochain pas
              </div>
              <h2 id="next-step-title" className="max-w-xl font-serif text-2xl font-bold leading-tight sm:text-3xl">
                {journey.nextAction.title}
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-navy-100">
                {journey.nextAction.detail}
              </p>
              <Link
                to={journey.nextAction.route}
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-gold-400 px-4 py-2.5 text-sm font-semibold text-navy-950 transition-colors hover:bg-gold-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {journey.nextAction.cta}
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-4 sm:p-5">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-navy-200">Préparation</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{journey.completedCount}<span className="text-base font-normal text-navy-200"> / {journey.totalCount}</span></p>
                </div>
                <span className="text-sm font-medium text-gold-300">{journey.progress}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-label="Étapes de préparation terminées"
                aria-valuemin={0}
                aria-valuemax={journey.totalCount}
                aria-valuenow={journey.completedCount}
              >
                <div className="h-full rounded-full bg-gold-400 transition-[width] duration-500" style={{ width: `${journey.progress}%` }} />
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-1" aria-label="Étapes de préparation">
                {journey.milestones.map((milestone) => (
                  <li key={milestone.id} className={`flex items-center gap-2 text-xs ${milestone.complete ? 'text-emerald-200' : 'text-navy-200'}`}>
                    <CheckCircle2 size={14} className={milestone.complete ? 'text-emerald-300' : 'text-white/30'} aria-hidden="true" />
                    {milestone.title}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Tools remain available without competing with the primary next step. */}
      <section className="mb-8" aria-labelledby="tools-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="tools-heading" className="font-serif text-xl font-bold text-navy-900">Vos espaces de préparation</h2>
            <p className="mt-1 text-sm text-navy-500">Revenez à chaque outil quand vous en avez besoin.</p>
          </div>
          <span className="hidden text-xs text-navy-400 sm:inline">Le simulateur reste exploratoire</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map(({ icon: Icon, title, desc, to }) => (
            <Link key={to} to={to} className="group rounded-xl border border-navy-100 bg-white p-4 transition-all hover:border-navy-200 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-50 text-navy-700 transition-colors group-hover:bg-gold-50 group-hover:text-gold-700">
                  <Icon size={18} />
                </span>
                <ArrowRight size={15} className="text-navy-300 transition-transform group-hover:translate-x-0.5 group-hover:text-navy-700" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold text-navy-800">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-navy-500">{desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* AI Assistant hint */}
      {activity.length > 0 && (
        <section className="bg-white rounded-xl border border-navy-100 p-5 mb-8" aria-labelledby="activity-heading">
          <h2 id="activity-heading" className="font-semibold text-navy-800 mb-4">Activité récente</h2>
          <ul className="space-y-3">
            {activity.slice(0, 8).map((event) => (
              <li key={event.id} className="flex items-start gap-3 text-sm">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-gold-500 flex-shrink-0" aria-hidden="true" />
                <span className="text-navy-700">
                  <strong className="font-medium">{event.actorName}</strong>{' '}
                  {activityLabel(event)}
                  <span className="block text-xs text-navy-400 mt-0.5">
                    {new Date(event.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* AI Assistant hint */}
      <div className="bg-gradient-to-r from-gold-50 to-amber-50/50 border border-gold-200/60 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-gold-100 text-gold-600 flex items-center justify-center flex-shrink-0">
            <Sparkles size={18} />
          </div>
          <div>
            <h3 className="font-medium text-navy-800 mb-1">Assistant IA disponible</h3>
            <p className="text-sm text-navy-600">
              Vous pouvez poser vos questions sur la transmission patrimoniale à notre assistant.
              Il vous guidera avec des informations générales adaptées à votre situation.
            </p>
            <Link to="/assistant" className="mt-3 text-sm font-medium text-gold-700 hover:text-gold-800 flex items-center gap-1">
              Poser une question
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function activityLabel(event: FamilyActivityEvent): string {
  const action = ({ created: 'a ajouté', updated: 'a modifié', deleted: 'a supprimé', accepted: 'a accepté', declined: 'a décliné', cancelled: 'a annulé' } as Record<string, string>)[event.action] || 'a effectué une action sur'
  const entity = ({ asset: 'un bien', canvas_answer: 'une réponse du questionnaire', checklist_item: 'une tâche', document: 'un document', family_member: 'un membre familial', invitation: 'une invitation' } as Record<string, string>)[event.entityType] || 'un élément'
  return `${action} ${entity}.`
}
