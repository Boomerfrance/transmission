import { Link } from 'react-router-dom'
import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  Landmark,
  FileText,
  Calculator,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  FileDown,
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { assets as assetsApi, canvas as canvasApi, documents as docsApi, checklist as checklistApi, family as familyApi, activity as activityApi, type FamilyActivityEvent } from '../lib/api'
import OnboardingWizard from '../components/OnboardingWizard'

const steps = [
  {
    icon: Users,
    title: 'Structure familiale',
    desc: 'Ajoutez les personnes concernées par votre transmission',
    to: '/arbre-familial',
    key: 'family',
  },
  {
    icon: Landmark,
    title: 'Cartographie patrimoine',
    desc: 'Inventoriez vos biens et avoirs',
    to: '/patrimoine',
    key: 'patrimony',
  },
  {
    icon: FileText,
    title: 'Documents',
    desc: 'Rassemblez les pièces nécessaires',
    to: '/documents',
    key: 'documents',
  },
  {
    icon: Calculator,
    title: 'Estimation indicative',
    desc: 'Explorez un scénario de succession ou de donation',
    to: '/simulateur',
    key: 'estimate',
  },
  {
    icon: FileDown,
    title: 'Dossier Notaire',
    desc: 'Exportez votre dossier complet en PDF',
    to: '/dossier',
    key: 'dossier',
  },
]

const statusConfig = {
  done: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50', label: 'Terminé' },
  current: { icon: Clock, color: 'text-navy-600', bg: 'bg-navy-100', label: 'En cours' },
  todo: { icon: AlertCircle, color: 'text-navy-300', bg: 'bg-navy-50', label: 'À faire' },
}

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
  const [showOnboarding, setShowOnboarding] = useState(false)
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

      const hasData = assetList.length > 0
        || familyList.length > 0
        || answeredCanvas.length > 0
        || docsList.some((document) => document.status !== 'a_fournir')
        || checkList.some((item) => item.isCompleted)
        || activityList.length > 0
      setShowOnboarding(!hasData && !localStorage.getItem('onboarding_dismissed'))
    } catch {
      // Do not turn unavailable data into empty states or show new-user onboarding.
      setLoadError(true)
      setShowOnboarding(false)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  // Compute step status dynamically
  const hasAssets = assetCount > 0
  const hasFamily = familyCount > 0
  const canvasDone = canvasAnswered >= TOTAL_CANVAS_QUESTIONS
  const canvasStarted = canvasAnswered > 0
  const allDocsObtained = docsTotal > 0 && docsObtained === docsTotal
  const someDocsStarted = docsObtained > 0
  const allCheckDone = checkTotal > 0 && checkDone === checkTotal
  const someCheckStarted = checkDone > 0

  function getStatus(key: string): 'done' | 'current' | 'todo' {
    switch (key) {
      case 'family':
        return hasFamily ? 'done' : 'current'
      case 'patrimony':
        if (hasAssets) return 'done'
        return hasFamily ? 'current' : 'todo'
      case 'canvas':
        if (canvasDone) return 'done'
        if (canvasStarted || hasAssets) return 'current'
        return 'todo'
      case 'documents':
        if (allDocsObtained) return 'done'
        if (someDocsStarted || canvasStarted) return 'current'
        return 'todo'
      case 'estimate':
        return hasAssets || canvasStarted || someDocsStarted ? 'current' : 'todo'
      case 'checklist':
        if (allCheckDone) return 'done'
        if (someCheckStarted || hasAssets) return 'current'
        return 'todo'
      case 'dossier':
        if (allCheckDone && allDocsObtained && canvasDone && hasAssets) return 'done'
        if (allDocsObtained && hasAssets) return 'current'
        return 'todo'
      default: return 'todo'
    }
  }

  const doneCount = steps.filter((s) => getStatus(s.key) === 'done').length
  // The estimate is an exploration step, so it is not counted as a persisted milestone.
  const progress = Math.round((doneCount / Math.max(steps.length - 1, 1)) * 100)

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

      {/* Onboarding wizard for new users */}
      {showOnboarding && (
        <OnboardingWizard
          onDismiss={() => {
            setShowOnboarding(false)
            localStorage.setItem('onboarding_dismissed', '1')
          }}
        />
      )}

      {/* Progress overview */}
      <div className="bg-gradient-to-r from-navy-800 to-navy-700 rounded-2xl p-6 sm:p-8 mb-8 text-white">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="text-navy-200 text-sm mb-1">Progression globale</div>
            <div className="text-3xl font-bold">{loading ? '…' : `${progress}%`}</div>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-600/50 text-sm">
            <Sparkles size={14} />
            {progress < 50 ? 'Phase 1 : Découverte' : progress < 100 ? 'Phase 2 : Préparation' : 'Phase 3 : Finalisation'}
          </div>
        </div>
        <div className="w-full bg-navy-600/50 rounded-full h-2.5">
          <div
            className="bg-gradient-to-r from-gold-400 to-gold-300 h-2.5 rounded-full transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-navy-300 mt-2">
          <span>Famille</span>
          <span>Patrimoine</span>
          <span>Documents</span>
          <span>Estimation</span>
          <span>Dossier</span>
        </div>
      </div>

      {/* Steps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {steps.map(({ icon: Icon, title, desc, to, key }) => {
          const status = getStatus(key)
          const cfg = statusConfig[status]
          const StatusIcon = cfg.icon
          return (
            <Link
              key={key}
              to={to}
              className={`group p-5 rounded-xl border transition-all ${
                status === 'current'
                  ? 'border-navy-300 bg-white shadow-md shadow-navy-100/40 ring-1 ring-navy-200'
                  : 'border-navy-100 bg-white hover:border-navy-200 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center`}>
                  <Icon size={20} />
                </div>
                <div className={`flex items-center gap-1.5 text-xs font-medium ${cfg.color}`}>
                  <StatusIcon size={13} />
                  {cfg.label}
                </div>
              </div>
              <h3 className="font-semibold text-navy-800 mb-1">{title}</h3>
              <p className="text-navy-500 text-sm mb-3">{desc}</p>
              {status === 'current' && (
                <div className="flex items-center gap-1 text-sm font-medium text-navy-600 group-hover:text-navy-800">
                  Continuer
                  <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                </div>
              )}
            </Link>
          )
        })}
      </div>

      {/* Stats bar */}
      {!loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-navy-100 p-4">
            <div className="text-xs text-navy-500 mb-1">Biens inventoriés</div>
            <div className="text-2xl font-bold text-navy-800">{assetCount}</div>
          </div>
          <div className="bg-white rounded-xl border border-navy-100 p-4">
            <div className="text-xs text-navy-500 mb-1">Questions canvas</div>
            <div className="text-2xl font-bold text-navy-800">{canvasAnswered} / {TOTAL_CANVAS_QUESTIONS}</div>
          </div>
          <div className="bg-white rounded-xl border border-navy-100 p-4">
            <div className="text-xs text-navy-500 mb-1">Documents obtenus</div>
            <div className="text-2xl font-bold text-navy-800">{docsObtained} / {docsTotal || '—'}</div>
          </div>
          <div className="bg-white rounded-xl border border-navy-100 p-4">
            <div className="text-xs text-navy-500 mb-1">Checklist</div>
            <div className="text-2xl font-bold text-navy-800">{checkDone} / {checkTotal || '—'}</div>
          </div>
        </div>
      )}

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
