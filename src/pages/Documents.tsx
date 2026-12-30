import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  Pencil,
  X,
  Loader2,
  CheckCircle,
  Clock,
  AlertCircle,
  FolderOpen,
  Filter,
  Upload,
  Download,
  File,
  ShieldAlert,
  MinusCircle,
} from 'lucide-react'
import { documents as docsApi, type Document } from '../lib/api'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'

const CATEGORIES = [
  { value: 'identite', label: 'Identité', emoji: '🪪' },
  { value: 'patrimoine', label: 'Patrimoine', emoji: '🏠' },
  { value: 'juridique', label: 'Juridique', emoji: '⚖️' },
  { value: 'fiscal', label: 'Fiscal', emoji: '📊' },
  { value: 'autre', label: 'Autre', emoji: '📎' },
]

const STATUS_OPTIONS = [
  { value: 'a_fournir', label: 'À fournir', icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  { value: 'en_cours', label: 'En cours', icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200' },
  { value: 'obtenu', label: 'Obtenu', icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
  { value: 'non_concerne', label: 'Non concerné', icon: MinusCircle, color: 'text-slate-600', bg: 'bg-slate-50 border-slate-200' },
]

const SUGGESTED_DOCS = [
  { name: 'Livret de famille', category: 'identite' },
  { name: 'Pièces d\'identité (CNI / Passeport)', category: 'identite' },
  { name: 'Acte de mariage / PACS', category: 'juridique' },
  { name: 'Titre(s) de propriété', category: 'patrimoine' },
  { name: 'Contrat(s) d\'assurance-vie', category: 'patrimoine' },
  { name: 'Relevés de comptes bancaires', category: 'patrimoine' },
  { name: 'Dernier avis d\'imposition', category: 'fiscal' },
  { name: 'Dernier avis IFI (si concerné)', category: 'fiscal' },
  { name: 'Testament (si existant)', category: 'juridique' },
  { name: 'Contrat de mariage', category: 'juridique' },
  { name: 'Acte de donation antérieur', category: 'juridique' },
]

interface FormData {
  name: string
  category: string
  status: string
  notes: string
}

const emptyForm: FormData = { name: '', category: 'identite', status: 'a_fournir', notes: '' }

const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2MB

export default function Documents() {
  const { canEditFamily } = useAuth()
  const [searchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const [docs, setDocs] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [pageError, setPageError] = useState('')
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [pendingFile, setPendingFile] = useState<{ name: string; type: string; size: number; data: string } | null>(null)
  const [statusPrefilledByFile, setStatusPrefilledByFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const documentNameRef = useRef<HTMLInputElement>(null)
  const formOpenerRef = useRef<HTMLButtonElement | null>(null)
  const formWasOpen = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(submitting)
  submittingRef.current = submitting
  const [addingSuggestion, setAddingSuggestion] = useState<string | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [filterCat, setFilterCat] = useState<string>(() =>
    CATEGORIES.some((category) => category.value === requestedCategory) ? requestedCategory! : 'all'
  )
  const [filterStatus, setFilterStatus] = useState<string>('all')

  useEffect(() => { loadDocs() }, [])
  useEffect(() => {
    if (!showForm) {
      if (formWasOpen.current) {
        formWasOpen.current = false
        formOpenerRef.current?.focus()
      }
      return
    }
    formWasOpen.current = true
    documentNameRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) resetForm()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showForm, editingId])

  async function loadDocs() {
    setLoading(true)
    setPageError('')
    try {
      const data = await docsApi.list()
      setDocs(data)
      setLoadError(false)
    } catch {
      setLoadError(true)
      setPageError('Impossible de charger les documents. Vérifiez votre connexion puis réessayez.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError('Indiquez un nom pour ce document.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const payload: Parameters<typeof docsApi.create>[0] = { ...form }
      if (pendingFile) {
        payload.fileName = pendingFile.name
        payload.fileType = pendingFile.type
        payload.fileSize = pendingFile.size
        payload.fileData = pendingFile.data
      }
      if (editingId) {
        const updated = await docsApi.update({ id: editingId, ...payload })
        setDocs((prev) => prev.map((d) => (d.id === editingId ? updated : d)))
        setFormSuccess('Document mis à jour.')
      } else {
        const created = await docsApi.create(payload)
        setDocs((prev) => [...prev, created])
        setFormSuccess('Document ajouté au suivi.')
      }
      resetForm()
    } catch {
      setFormError('Enregistrement impossible. Vérifiez votre connexion puis réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!/\.(pdf|jpe?g|png|docx?)$/i.test(file.name)) {
      setFormError('Format non pris en charge. Choisissez un PDF, une image JPG ou PNG, ou un document Word.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setFormError('Ce fichier dépasse 2 Mo. Choisissez un fichier plus léger.')
      e.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string' || !reader.result.includes(',')) {
        setFormError('Lecture du fichier impossible. Essayez de le sélectionner à nouveau.')
        return
      }
      const base64 = reader.result.split(',')[1]
      setPendingFile({ name: file.name, type: file.type, size: file.size, data: base64 })
      setFormError('')
      if (form.status === 'a_fournir') {
        setForm(current => ({ ...current, status: 'obtenu' }))
        setStatusPrefilledByFile(true)
      }
      if (!form.name.trim()) setForm(f => ({ ...f, name: file.name.replace(/\.[^.]+$/, '') }))
    }
    reader.onerror = () => setFormError('Lecture du fichier impossible. Essayez de le sélectionner à nouveau.')
    reader.readAsDataURL(file)
  }

  async function handleDownload(doc: Document) {
    setPageError('')
    try {
      const result = await docsApi.download(doc.id)
      const link = document.createElement('a')
      link.href = `data:${result.fileType};base64,${result.fileData}`
      link.download = result.fileName || doc.name
      link.click()
    } catch {
      setPageError('Téléchargement impossible. Vérifiez votre connexion puis réessayez.')
    }
  }

  async function handleDelete(id: string): Promise<boolean> {
    setDeletingId(id)
    setPageError('')
    try {
      await docsApi.delete(id)
      setDocs((prev) => prev.filter((d) => d.id !== id))
      return true
    } catch {
      setPageError('Suppression impossible. Vérifiez votre connexion puis réessayez.')
      return false
    } finally {
      setDeletingId(null)
    }
  }

  async function handleStatusChange(doc: Document, newStatus: string) {
    setUpdatingStatusId(doc.id)
    setPageError('')
    try {
      const updated = await docsApi.update({ id: doc.id, status: newStatus })
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)))
    } catch {
      setPageError(`Impossible de modifier le statut de « ${doc.name} ».`)
    } finally {
      setUpdatingStatusId(null)
    }
  }

  function startAdd(trigger: HTMLButtonElement, category = 'identite') {
    formOpenerRef.current = trigger
    setFormSuccess('')
    resetForm(category)
    setShowForm(true)
  }
  function startEdit(doc: Document, trigger: HTMLButtonElement) {
    formOpenerRef.current = trigger
    setFormSuccess('')
    setForm({ name: doc.name, category: doc.category, status: doc.status, notes: doc.notes || '' })
    setEditingId(doc.id)
    setShowForm(true)
    setStatusPrefilledByFile(false)
  }

  function resetForm(category = 'identite') {
    setForm({ ...emptyForm, category })
    setEditingId(null)
    setShowForm(false)
    setPendingFile(null)
    setStatusPrefilledByFile(false)
    setFormError('')
  }

  async function addSuggested(sug: { name: string; category: string }) {
    // Don't add if already exists
    if (docs.some((d) => d.name === sug.name)) return
    setAddingSuggestion(sug.name)
    setPageError('')
    try {
      const created = await docsApi.create({ name: sug.name, category: sug.category })
      setDocs((prev) => [...prev, created])
    } catch {
      setPageError(`Impossible d’ajouter « ${sug.name} ». Réessayez.`)
    } finally {
      setAddingSuggestion(null)
    }
  }

  const filtered = docs.filter((d) => {
    if (filterCat !== 'all' && d.category !== filterCat) return false
    if (filterStatus !== 'all' && d.status !== filterStatus) return false
    return true
  })

  const stats = {
    total: docs.length,
    obtenu: docs.filter((d) => d.status === 'obtenu').length,
    enCours: docs.filter((d) => d.status === 'en_cours').length,
    aFournir: docs.filter((d) => d.status === 'a_fournir').length,
    nonConcerne: docs.filter((d) => d.status === 'non_concerne').length,
  }

  const progress = stats.total > 0 ? Math.round(((stats.obtenu + stats.nonConcerne) / stats.total) * 100) : 0

  if (loading && !loadError) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-navy-500" />
        <span className="ml-2 text-navy-500">Chargement des documents...</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading} aria-labelledby="documents-load-error-title">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertCircle size={22} aria-hidden="true" />
        </div>
        <h1 id="documents-load-error-title" className="mb-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Vos documents n’ont pas pu être chargés.</h1>
        <p className="mb-6 max-w-xl text-sm leading-relaxed text-navy-600">Nous ne pouvons pas confirmer l’état des pièces suivies. Réessayez avant d’ajouter ou de modifier le suivi.</p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button
          type="button"
          onClick={() => { if (!loading) void loadDocs() }}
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
            Documents
          </h1>
          <p className="text-navy-500 text-sm">
            Suivez l'état des pièces à fournir pour le dossier de transmission.
          </p>
        </div>
        {canEditFamily && <button
          onClick={(event) => startAdd(event.currentTarget, filterCat === 'all' ? 'identite' : filterCat)}
          aria-label="Ajouter un document"
          className="flex min-h-11 flex-shrink-0 items-center justify-center gap-1.5 rounded-lg bg-navy-800 px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-700 sm:px-4"
        >
          <Plus size={16} />
          <span className="hidden sm:inline">Ajouter</span>
        </button>}
      </div>

      <aside className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4" aria-label="Confidentialité des documents">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-navy-700">
          Les fichiers ajoutés sont visibles par les membres qui ont accès à cet espace familial. Ils ne sont pas chiffrés de bout en bout par l’application. Ajoutez uniquement les pièces utiles à votre préparation et évitez d’y déposer des documents particulièrement sensibles.
        </p>
      </aside>

      {pageError && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3" role="alert">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-red-500" />
          <p className="text-sm text-red-700">{pageError}</p>
          <button type="button" onClick={() => void loadDocs()} className="ml-auto inline-flex min-h-11 flex-shrink-0 items-center rounded px-2 text-sm font-medium text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">
            Recharger
          </button>
        </div>
      )}
      {formSuccess && <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{formSuccess}</p>}

      {/* Progress bar */}
      <div className="bg-paper-50 rounded-2xl border border-navy-900/10/60 shadow-sm p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-navy-700">Pièces obtenues ou déclarées non concernées</span>
          <span className="text-lg font-bold text-navy-800">{progress}%</span>
        </div>
        <div
          className="mb-3 h-2.5 w-full rounded-full bg-navy-100"
          role="progressbar"
          aria-label="Progression des documents obtenus ou déclarés non concernés"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            className="bg-gradient-to-r from-green-500 to-emerald-400 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          <div className="bg-green-50 rounded-lg p-2">
            <div className="text-lg font-bold text-green-700">{stats.obtenu}</div>
            <div className="text-xs text-green-600">Obtenus</div>
          </div>
          <div className="bg-blue-50 rounded-lg p-2">
            <div className="text-lg font-bold text-blue-700">{stats.enCours}</div>
            <div className="text-xs text-blue-600">En cours</div>
          </div>
          <div className="bg-amber-50 rounded-lg p-2">
            <div className="text-lg font-bold text-amber-700">{stats.aFournir}</div>
            <div className="text-xs text-amber-600">À fournir</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2">
            <div className="text-lg font-bold text-slate-700">{stats.nonConcerne}</div>
            <div className="text-xs text-slate-600">Non concernés</div>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-navy-500">Une pièce facultative ou sans lien avec votre situation peut être marquée « Non concerné ». Cela clôt son suivi sans indiquer qu’un fichier a été obtenu.</p>
      </div>

      {/* Suggestions (only if < 5 docs) */}
      {docs.length < 5 && !pageError && (
        <div className="bg-navy-50 border border-navy-900/10 rounded-xl p-4 mb-6">
          <p className="text-sm font-medium text-navy-700 mb-2">Documents recommandés :</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_DOCS.filter((s) => !docs.some((d) => d.name === s.name)).slice(0, 6).map((sug) => (
              <button
                key={sug.name}
                onClick={() => addSuggested(sug)}
                disabled={addingSuggestion !== null}
                className="min-h-11 rounded-full border border-navy-200 px-3 py-2 text-left text-xs text-navy-600 transition-colors hover:border-navy-300 hover:bg-paper-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60"
              >
                {addingSuggestion === sug.name ? 'Ajout…' : `+ ${sug.name}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      {docs.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4 items-center">
          <Filter size={14} className="text-navy-500" />
          <select
            aria-label="Filtrer par catégorie"
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="min-h-11 rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-xs text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            <option value="all">Toutes catégories</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
            ))}
          </select>
          <select
            aria-label="Filtrer par statut"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="min-h-11 rounded-lg border border-navy-200 bg-paper-50 px-3 py-2 text-xs text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            <option value="all">Tous statuts</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      )}

      {/* Form (modal-like) */}
      {canEditFamily && showForm && (
        <div className="mb-6 rounded-2xl border border-navy-200 bg-paper-50 p-4 shadow-lg sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-navy-800">
              {editingId ? 'Modifier le document' : 'Ajouter un document'}
            </h2>
            <button onClick={() => resetForm()} aria-label="Fermer le formulaire" disabled={submitting} className="min-h-11 min-w-11 rounded-lg text-navy-500 hover:bg-navy-50 hover:text-navy-600 disabled:opacity-50">
              <X size={18} />
            </button>
          </div>
          {formError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label htmlFor="document-name" className="block text-sm font-medium text-navy-700 mb-1">Nom du document</label>
              <input
                ref={documentNameRef}
                id="document-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ex: Titre de propriété — résidence principale"
                className="min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              <div>
                <label htmlFor="document-category" className="block text-sm font-medium text-navy-700 mb-1">Catégorie</label>
                <select
                  id="document-category"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="document-status" className="block text-sm font-medium text-navy-700 mb-1">Statut</label>
                <select
                  id="document-status"
                  value={form.status}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, status: e.target.value }))
                    setStatusPrefilledByFile(false)
                  }}
                  className="min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="document-notes" className="block text-sm font-medium text-navy-700 mb-1">Notes (optionnel)</label>
              <textarea
                id="document-notes"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Où trouver ce document, remarques..."
                rows={2}
                className="min-h-11 w-full resize-y rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:border-navy-400 focus:outline-none focus:ring-2 focus:ring-navy-500/20"
              />
            </div>

            {/* File upload */}
            <div>
              <label htmlFor="document-file" className="block text-sm font-medium text-navy-700 mb-1">Fichier (optionnel)</label>
              <p id="document-file-help" className="mb-2 text-xs leading-relaxed text-navy-500">Formats acceptés : PDF, JPG/PNG ou Word. Taille maximale : 2 Mo.</p>
              <input
                id="document-file"
                ref={fileInputRef}
                type="file"
                onChange={handleFileSelect}
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                aria-describedby="document-file-help"
                className="hidden"
              />
              {pendingFile ? (
                <div className="flex min-h-11 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <File size={16} className="text-emerald-600 flex-shrink-0" />
                  <span className="text-sm text-emerald-700 flex-1 truncate">{pendingFile.name}</span>
                  <span className="text-xs text-emerald-500">{(pendingFile.size / 1024).toFixed(0)} Ko</span>
                  <button type="button" onClick={() => {
                    setPendingFile(null)
                    if (statusPrefilledByFile) setForm(current => ({ ...current, status: 'a_fournir' }))
                    setStatusPrefilledByFile(false)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }} aria-label="Retirer le fichier sélectionné" className="min-h-11 min-w-11 rounded-lg text-emerald-700 hover:bg-emerald-100 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-describedby="document-file-help"
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-navy-200 px-3 py-3 text-sm text-navy-500 transition-colors hover:border-navy-400 hover:text-navy-700"
                >
                  <Upload size={16} />
                  Choisir un fichier
                </button>
              )}
              {pendingFile && statusPrefilledByFile && (
                <p className="mt-2 text-xs text-navy-500" role="status">Le statut est passé à « Obtenu » avec la pièce jointe. Vous pouvez encore le modifier.</p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-navy-900/10 pt-3">
              <button type="button" onClick={() => resetForm()} disabled={submitting} className="min-h-11 rounded-lg px-4 py-2 text-sm text-navy-600 hover:bg-navy-50 hover:text-navy-800 disabled:opacity-50">
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-11 items-center gap-1.5 rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-navy-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : null}
                {editingId ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Document list */}
      {filtered.length === 0 && docs.length === 0 && pageError ? null : filtered.length === 0 && docs.length === 0 ? (
        <div className="text-center py-16 bg-paper-50 rounded-2xl border border-navy-900/10/60">
          <FolderOpen size={48} className="mx-auto text-navy-500 mb-4" />
          <h3 className="font-semibold text-navy-700 mb-1">Aucun document</h3>
          <p className="text-sm text-navy-500 mb-4">
            {canEditFamily ? 'Ajoutez les documents nécessaires à votre dossier.' : 'Aucun document partagé n’a encore été ajouté à cet espace familial.'}
          </p>
          {canEditFamily && <button
            onClick={(event) => startAdd(event.currentTarget, filterCat === 'all' ? 'identite' : filterCat)}
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-navy-700 underline underline-offset-2 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            + Ajouter un document
          </button>}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-navy-900/10 bg-paper-50 px-4 py-8 text-center text-sm text-navy-500">
          <p>Aucun document ne correspond aux filtres.</p>
          <button
            type="button"
            onClick={() => {
              setFilterCat('all')
              setFilterStatus('all')
            }}
            className="min-h-11 rounded-lg border border-navy-200 px-4 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => {
            const cat = CATEGORIES.find((c) => c.value === doc.category)
            const statusCfg = STATUS_OPTIONS.find((s) => s.value === doc.status) || STATUS_OPTIONS[0]
            return (
              <div
                key={doc.id}
                className="rounded-xl border border-navy-900/10/60 bg-paper-50 p-4 shadow-sm transition-colors hover:border-navy-200"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-navy-50 flex items-center justify-center flex-shrink-0 text-lg">
                      {cat?.emoji || '📎'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-navy-800 text-sm flex items-center gap-1.5">
                        {doc.name}
                        {doc.fileName && <File size={12} className="text-emerald-500 flex-shrink-0" />}
                      </h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs text-navy-500">{cat?.label || doc.category}</span>
                        {doc.fileName && (
                          <span className="text-xs text-emerald-500">{doc.fileName}</span>
                        )}
                        {doc.notes && (
                          <span className="text-xs text-navy-500 truncate max-w-48">• {doc.notes}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
                    {/* Status selector */}
                    {canEditFamily ? (
                      <select
                        value={doc.status}
                        onChange={(e) => handleStatusChange(doc, e.target.value)}
                        aria-label={`Statut de ${doc.name}`}
                        disabled={updatingStatusId === doc.id || deletingId === doc.id}
                        className={`min-h-11 rounded-full border px-3 py-2 text-xs font-medium ${statusCfg.bg} ${statusCfg.color} cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    ) : <span className={`rounded-full border px-3 py-2 text-xs font-medium ${statusCfg.bg} ${statusCfg.color}`}>{statusCfg.label}</span>}
                    {doc.fileName && (
                      <button type="button" onClick={() => handleDownload(doc)} aria-label={`Télécharger ${doc.fileName}`} className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 hover:bg-emerald-50 hover:text-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
                        <Download size={14} aria-hidden="true" />
                      </button>
                    )}
                    {canEditFamily && <button type="button" onClick={(event) => startEdit(doc, event.currentTarget)} disabled={deletingId === doc.id} aria-label={`Modifier ${doc.name}`} className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 hover:bg-navy-50 hover:text-navy-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-50">
                      <Pencil size={14} aria-hidden="true" />
                    </button>}
                    {canEditFamily && <ConfirmDeleteAction
                      itemName={doc.name}
                      description={doc.fileName ? 'La fiche et le fichier joint seront supprimés de l’espace familial.' : 'La fiche sera supprimée de la liste partagée de documents.'}
                      onConfirm={() => handleDelete(doc.id)}
                      disabled={deletingId !== null && deletingId !== doc.id}
                      busy={deletingId === doc.id}
                    />}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
