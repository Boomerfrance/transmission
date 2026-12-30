import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckSquare,
  Square,
  Plus,
  X,
  Loader2,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Trophy,
  FilePlus2,
  AlertCircle,
} from 'lucide-react'
import { checklist as checklistApi, documents as documentsApi, type ChecklistItem, type Document } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'

const CATEGORY_META: Record<string, { label: string; emoji: string; color: string }> = {
  documents: { label: 'Documents à rassembler', emoji: '📄', color: 'border-l-amber-400' },
  patrimoine: { label: 'Inventaire du patrimoine', emoji: '🏠', color: 'border-l-blue-400' },
  famille: { label: 'Dialogue familial', emoji: '👨‍👩‍👧‍👦', color: 'border-l-purple-400' },
  juridique: { label: 'Aspects juridiques', emoji: '⚖️', color: 'border-l-navy-400' },
  fiscal: { label: 'Fiscalité', emoji: '📊', color: 'border-l-green-400' },
}

const CATEGORY_ORDER = ['documents', 'patrimoine', 'famille', 'juridique', 'fiscal']

const DOCUMENT_TASKS: Record<number, { category: string; categoryLabel: string }> = {
  1: { category: 'identite', categoryLabel: 'Identité' },
  2: { category: 'identite', categoryLabel: 'Identité' },
  3: { category: 'patrimoine', categoryLabel: 'Patrimoine' },
  4: { category: 'patrimoine', categoryLabel: 'Patrimoine' },
  5: { category: 'patrimoine', categoryLabel: 'Patrimoine' },
}

export default function Checklist() {
  const navigate = useNavigate()
  const { canEditFamily } = useAuth()
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [checklistLoadError, setChecklistLoadError] = useState(false)
  const [error, setError] = useState('')
  const [documentError, setDocumentError] = useState('')
  const [formError, setFormError] = useState('')
  const [addSuccess, setAddSuccess] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('documents')
  const [newDesc, setNewDesc] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set())
  const [toggling, setToggling] = useState<string | null>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const newTitleRef = useRef<HTMLInputElement>(null)
  const addFormWasOpen = useRef(false)
  const submittingRef = useRef(submitting)
  submittingRef.current = submitting

  useEffect(() => { loadItems() }, [])
  useEffect(() => {
    if (!showAdd) {
      if (addFormWasOpen.current) {
        addFormWasOpen.current = false
        addButtonRef.current?.focus()
      }
      return
    }
    addFormWasOpen.current = true
    newTitleRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) {
        setShowAdd(false)
        setFormError('')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAdd])

  async function loadItems() {
    setLoading(true)
    setError('')
    try {
      const data = await checklistApi.list()
      setItems(data)
      setChecklistLoadError(false)
    } catch {
      setChecklistLoadError(true)
    }
    try {
      setDocuments(await documentsApi.list())
      setDocumentError('')
    } catch {
      setDocumentError('Le suivi des pièces est momentanément indisponible.')
    }
    setLoading(false)
  }

  async function handleToggle(item: ChecklistItem) {
    setToggling(item.id)
    setError('')
    try {
      const updated = await checklistApi.toggle(item.id, !item.isCompleted)
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)))
    } catch {
      setError(`Impossible de mettre à jour « ${item.title} ».`)
    } finally {
      setToggling(null)
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) {
      setFormError('Indiquez un titre pour cette étape.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const created = await checklistApi.create({
        title: newTitle,
        category: newCategory,
        description: newDesc || undefined,
      })
      setItems((prev) => [...prev, created])
      setNewTitle('')
      setNewDesc('')
      setAddSuccess(`Étape ajoutée dans « ${CATEGORY_META[created.category]?.label || created.category} ».`)
      setShowAdd(false)
    } catch {
      setFormError('Impossible d’ajouter cette étape. Vérifiez votre connexion puis réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string): Promise<boolean> {
    setError('')
    try {
      await checklistApi.delete(id)
      setItems((prev) => prev.filter((i) => i.id !== id))
      return true
    } catch {
      setError('Impossible de supprimer cette étape. Réessayez.')
      return false
    }
  }

  function toggleCategory(cat: string) {
    setCollapsedCats((prev) => {
      const next = new Set(prev)
      if (next.has(cat)) next.delete(cat)
      else next.add(cat)
      return next
    })
  }

  const completed = items.filter((i) => i.isCompleted).length
  const total = items.length
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0
  const allDone = total > 0 && completed === total

  function linkedDocuments(item: ChecklistItem): Document[] {
    const task = DOCUMENT_TASKS[item.sortOrder]
    if (!task || item.category !== 'documents') return []
    return documents.filter((doc) => doc.category === task.category)
  }

  // Group items by category
  const grouped = CATEGORY_ORDER.reduce((acc, cat) => {
    const catItems = items.filter((i) => i.category === cat)
    if (catItems.length > 0) acc.push({ category: cat, items: catItems })
    return acc
  }, [] as { category: string; items: ChecklistItem[] }[])

  // Add any categories not in CATEGORY_ORDER
  const knownCats = new Set(CATEGORY_ORDER)
  const unknownItems = items.filter((i) => !knownCats.has(i.category))
  if (unknownItems.length > 0) {
    grouped.push({ category: 'autre', items: unknownItems })
  }

  if (loading && !checklistLoadError) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-navy-500" />
        <span className="ml-2 text-navy-500">Chargement de la checklist...</span>
      </div>
    )
  }

  if (checklistLoadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading} aria-labelledby="checklist-load-error-title">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertCircle size={22} aria-hidden="true" />
        </div>
        <h1 id="checklist-load-error-title" className="mb-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Votre checklist n’a pas pu être chargée.</h1>
        <p className="mb-6 max-w-xl text-sm leading-relaxed text-navy-600">Nous ne pouvons pas confirmer les étapes déjà suivies. Réessayez avant de modifier la checklist.</p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button
          type="button"
          onClick={() => { if (!loading) void loadItems() }}
          aria-disabled={loading}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-800 aria-disabled:cursor-wait aria-disabled:opacity-70"
        >
          {loading ? 'Nouvelle tentative…' : 'Réessayer'}
        </button>
      </section>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 mb-1">
            Checklist de préparation
          </h1>
          <p className="text-navy-500 text-sm">
            Vérifiez chaque étape avant votre rendez-vous chez le notaire.
          </p>
        </div>
        {canEditFamily && <button
          ref={addButtonRef}
          onClick={() => {
            setFormError('')
            setAddSuccess('')
            setShowAdd(true)
          }}
          aria-label="Ajouter une étape"
          className="flex min-h-11 flex-shrink-0 items-center justify-center gap-1.5 rounded-lg bg-navy-800 px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500 sm:px-4"
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Ajouter</span>
        </button>}
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3" role="alert">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={() => void loadItems()} className="ml-auto min-h-11 flex-shrink-0 rounded px-2 text-sm font-medium text-red-700 hover:bg-red-100">Recharger</button>
        </div>
      )}

      {addSuccess && <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{addSuccess}</p>}

      {documentError && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
          {documentError} Les étapes de préparation restent disponibles.
        </div>
      )}

      {/* Progress card */}
      <div className={`rounded-2xl border shadow-sm p-6 mb-6 ${allDone ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-200' : 'bg-paper-50 border-navy-900/10/60'}`}>
        {allDone ? (
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
              <Trophy size={28} className="text-green-600" />
            </div>
            <div>
              <h2 className="font-bold text-green-800 text-lg">Toutes les étapes sont cochées</h2>
              <p className="text-sm text-green-700">Votre liste de préparation est terminée. Faites confirmer les pièces et démarches requises avec votre notaire.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-navy-500" />
                <span className="text-sm font-medium text-navy-700">Avancement global</span>
              </div>
              <span className="text-lg font-bold text-navy-800">{completed} / {total}</span>
            </div>
            <div
              className="mb-2 h-3 w-full rounded-full bg-navy-100"
              role="progressbar"
              aria-label="Avancement de la checklist"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={completed}
            >
              <div
                className="bg-gradient-to-r from-navy-600 to-navy-500 h-3 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-navy-500">{progress}% terminé</p>
          </>
        )}
      </div>

      {/* Add form */}
      {canEditFamily && showAdd && (
        <div className="mb-6 rounded-xl border border-navy-200 bg-paper-50 p-4 shadow-lg sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-navy-800 text-sm">Ajouter une étape personnalisée</h3>
            <button onClick={() => { setShowAdd(false); setFormError('') }} aria-label="Fermer le formulaire" disabled={submitting} className="min-h-11 min-w-11 rounded-lg text-navy-500 hover:bg-navy-50 hover:text-navy-600 disabled:opacity-50">
              <X size={16} />
            </button>
          </div>
          {formError && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
          <form onSubmit={handleAdd} className="space-y-3">
            <label htmlFor="checklist-new-title" className="block text-sm font-medium text-navy-700">Titre de l’étape</label>
            <input
              ref={newTitleRef}
              id="checklist-new-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titre de l'étape..."
              className="min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500/20"
              required
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              <label htmlFor="checklist-new-category" className="sr-only">Catégorie de l’étape</label>
              <select
                id="checklist-new-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="min-h-11 flex-1 rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500/20"
              >
                {CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>{CATEGORY_META[c]?.emoji} {CATEGORY_META[c]?.label || c}</option>
                ))}
              </select>
            </div>
            <label htmlFor="checklist-new-description" className="block text-sm font-medium text-navy-700">Description (optionnel)</label>
            <textarea
              id="checklist-new-description"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description (optionnel)..."
              rows={2}
              className="min-h-20 w-full resize-y rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy-500/20"
            />
            <div className="flex justify-end gap-2 border-t border-navy-900/10 pt-3">
              <button type="button" onClick={() => { setShowAdd(false); setFormError('') }} disabled={submitting} className="min-h-11 rounded-lg px-4 py-2 text-sm text-navy-600 hover:bg-navy-50 disabled:opacity-50">
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-11 items-center gap-1.5 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Ajouter
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Grouped checklist */}
      <div className="space-y-4">
        {grouped.map(({ category, items: catItems }) => {
          const meta = CATEGORY_META[category] || { label: category, emoji: '📋', color: 'border-l-navy-300' }
          const catCompleted = catItems.filter((i) => i.isCompleted).length
          const collapsed = collapsedCats.has(category)
          return (
            <div key={category} className={`bg-paper-50 rounded-xl border border-navy-900/10/60 shadow-sm overflow-hidden border-l-4 ${meta.color}`}>
              {/* Category header */}
              <button
                onClick={() => toggleCategory(category)}
                aria-expanded={!collapsed}
                className="flex min-h-11 w-full items-center justify-between px-5 py-3.5 transition-colors hover:bg-navy-50/30"
              >
                <div className="flex items-center gap-2.5">
                  {collapsed ? <ChevronRight size={16} className="text-navy-500" /> : <ChevronDown size={16} className="text-navy-500" />}
                  <span className="text-lg">{meta.emoji}</span>
                  <span className="font-semibold text-navy-800 text-sm">{meta.label}</span>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                  catCompleted === catItems.length
                    ? 'bg-green-100 text-green-700'
                    : 'bg-navy-100 text-navy-600'
                }`}>
                  {catCompleted} / {catItems.length}
                </span>
              </button>

              {/* Items */}
              {!collapsed && (
                <div className="divide-y divide-navy-50">
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      className={`group flex flex-col gap-2 px-4 py-3.5 transition-colors sm:flex-row sm:items-start sm:px-5 ${
                        item.isCompleted ? 'bg-green-50/30' : 'hover:bg-navy-50/20'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          onClick={() => handleToggle(item)}
                          disabled={!canEditFamily || toggling === item.id}
                          aria-label={`${canEditFamily ? (item.isCompleted ? 'Décocher' : 'Cocher') : 'État'} : ${item.title}`}
                          aria-pressed={item.isCompleted}
                          className="mt-0.5 flex min-h-11 min-w-11 flex-shrink-0 items-center justify-center rounded-lg hover:bg-navy-100 disabled:opacity-50"
                        >
                          {toggling === item.id ? (
                            <Loader2 size={20} className="animate-spin text-navy-500" />
                          ) : item.isCompleted ? (
                            <CheckSquare size={20} className="text-green-500" />
                          ) : (
                            <Square size={20} className="text-navy-500 hover:text-navy-500" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1 pt-1.5">
                          <p className={`text-sm ${item.isCompleted ? 'text-navy-500 line-through' : 'text-navy-800'}`}>
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="mt-0.5 text-xs text-navy-500">{item.description}</p>
                          )}
                          {item.category === 'documents' && DOCUMENT_TASKS[item.sortOrder] && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                              {(() => {
                                const linked = linkedDocuments(item)
                                const obtained = linked.filter((doc) => doc.status === 'obtenu').length
                                const notApplicable = linked.filter((doc) => doc.status === 'non_concerne').length
                                return (
                                  <span className="text-xs text-navy-500">
                                    {linked.length > 0
                                      ? `${obtained} pièce${obtained > 1 ? 's' : ''} obtenue${obtained > 1 ? 's' : ''} · ${notApplicable} déclarée${notApplicable > 1 ? 's' : ''} non concernée${notApplicable > 1 ? 's' : ''} parmi ${linked.length} suivie${linked.length > 1 ? 's' : ''} dans la catégorie ${DOCUMENT_TASKS[item.sortOrder].categoryLabel}. Vérifiez les intitulés.`
                                      : `Aucune pièce suivie dans la catégorie ${DOCUMENT_TASKS[item.sortOrder].categoryLabel}.`}
                                  </span>
                                )
                              })()}
                              <button
                                onClick={() => navigate(`/documents?category=${DOCUMENT_TASKS[item.sortOrder].category}`)}
                                className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-xs font-medium text-navy-700 hover:bg-navy-100"
                              >
                                <FilePlus2 size={14} />
                                Gérer les pièces
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      {canEditFamily && !item.isDefault && (
                        <ConfirmDeleteAction
                          itemName={item.title}
                          description="Cette étape sera retirée de la checklist partagée de la famille."
                          onConfirm={() => handleDelete(item.id)}
                          className="self-end sm:self-auto sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
