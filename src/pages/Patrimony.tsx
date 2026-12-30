import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Home,
  Briefcase,
  PiggyBank,
  TrendingUp,
  Plus,
  Edit2,
  X,
  Check,
  Landmark,
  Loader2,
  AlertCircle,
  CreditCard,
  ArrowDown,
  ArrowUp,
  Scale,
} from 'lucide-react'
import { assets as assetsApi, type Asset as ApiAsset } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import ConfirmDeleteAction from '../components/ConfirmDeleteAction'

type AssetCategory = 'immobilier' | 'financier' | 'professionnel' | 'autre' | 'dette'

interface Asset {
  id: string
  category: AssetCategory
  label: string
  value: number
  notes: string
}

const categoryConfig: Record<AssetCategory, { icon: React.ElementType; label: string; color: string; bg: string; isDebt?: boolean }> = {
  immobilier: { icon: Home, label: 'Immobilier', color: 'text-gold-700', bg: 'bg-gold-50' },
  financier: { icon: PiggyBank, label: 'Financier', color: 'text-emerald-600', bg: 'bg-emerald-50' },
  professionnel: { icon: Briefcase, label: 'Professionnel', color: 'text-amber-600', bg: 'bg-amber-50' },
  autre: { icon: TrendingUp, label: 'Autre', color: 'text-navy-600', bg: 'bg-navy-50' },
  dette: { icon: CreditCard, label: 'Dettes & Passif', color: 'text-seal-600', bg: 'bg-seal-50', isDebt: true },
}

const actifCategories: AssetCategory[] = ['immobilier', 'financier', 'professionnel', 'autre']
const debtCategory: AssetCategory = 'dette'

function fmt(n: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
}

function parseEuroAmount(value: string): number | null {
  const compact = value.replace(/[\s\u00a0\u202f]/g, '').trim()
  if (!compact) return null

  let normalized = compact
  if (compact.includes(',')) {
    normalized = compact.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(compact)) {
    normalized = compact.replace(/\./g, '')
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null
  const amount = Number(normalized)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

function apiToLocal(a: ApiAsset): Asset {
  return {
    id: a.id,
    category: (a.category as AssetCategory) || 'autre',
    label: a.label,
    value: parseFloat(a.value) || 0,
    notes: a.notes || '',
  }
}

export default function Patrimony() {
  const { canEditFamily } = useAuth()
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState({ category: 'immobilier' as AssetCategory, label: '', value: '', notes: '' })
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const formDialogRef = useRef<HTMLDivElement>(null)
  const formOpenerRef = useRef<HTMLElement | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    if (!showForm) return

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) {
        setShowForm(false)
        return
      }
      if (event.key !== 'Tab') return

      const dialog = formDialogRef.current
      const focusable = dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.body.style.overflow = 'hidden'
    formDialogRef.current?.querySelector<HTMLInputElement>('input')?.focus()
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      formOpenerRef.current?.focus()
    }
  }, [showForm])

  const loadAssets = useCallback(async () => {
    setLoading(true)
    try {
      const items = await assetsApi.list()
      setAssets(items.map(apiToLocal))
      setLoadError(false)
    } catch (err) {
      setLoadError(true)
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadAssets() }, [loadAssets])

  const actifAssets = assets.filter((a) => a.category !== debtCategory)
  const debtAssets = assets.filter((a) => a.category === debtCategory)
  const totalActif = actifAssets.reduce((s, a) => s + a.value, 0)
  const totalPassif = debtAssets.reduce((s, a) => s + a.value, 0)
  const totalNet = totalActif - totalPassif

  const byCategoryActif = actifAssets.reduce((acc, a) => {
    acc[a.category] = (acc[a.category] || 0) + a.value
    return acc
  }, {} as Record<AssetCategory, number>)

  const openForm = (asset?: Asset) => {
    formOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setFormError('')
    if (asset) {
      setEditId(asset.id)
      setForm({ category: asset.category, label: asset.label, value: String(asset.value), notes: asset.notes })
    } else {
      setEditId(null)
      setForm({ category: 'immobilier', label: '', value: '', notes: '' })
    }
    setShowForm(true)
  }

  const openDebtForm = () => {
    formOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setFormError('')
    setEditId(null)
    setForm({ category: 'dette', label: '', value: '', notes: '' })
    setShowForm(true)
  }

  const saveAsset = async () => {
    const value = parseEuroAmount(form.value)
    if (!form.label.trim()) {
      setFormError('Ajoutez une description pour identifier ce bien ou cette dette.')
      return
    }
    if (value === null) {
      setFormError('Saisissez un montant supérieur à 0, avec au plus deux décimales. Exemple : 125 000,50.')
      return
    }

    setSubmitting(true)
    submittingRef.current = true
    setFormError('')
    try {
      if (editId) {
        const updated = await assetsApi.update({ id: editId, category: form.category, label: form.label, value, notes: form.notes || undefined })
        setAssets((prev) => prev.map((a) => a.id === editId ? apiToLocal(updated) : a))
      } else {
        const created = await assetsApi.create({ category: form.category, label: form.label, value, notes: form.notes || undefined })
        setAssets((prev) => [...prev, apiToLocal(created)])
      }
      setShowForm(false)
    } catch (err) {
      console.error('Save error:', err)
      setFormError('Erreur lors de la sauvegarde. Vérifiez votre connexion puis réessayez.')
    }
    setSubmitting(false)
    submittingRef.current = false
  }

  const deleteAsset = async (id: string) => {
    setDeletingId(id)
    try {
      await assetsApi.delete(id)
      setAssets((prev) => prev.filter((a) => a.id !== id))
      return true
    } catch (err) {
      console.error('Delete error:', err)
      setError('Erreur lors de la suppression.')
      return false
    } finally {
      setDeletingId(null)
    }
  }

  if (loading && !loadError) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-navy-500" />
        <span className="ml-2 text-navy-500">Chargement du patrimoine...</span>
      </div>
    )
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading} aria-labelledby="patrimony-load-error-title">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertCircle size={22} aria-hidden="true" />
        </div>
        <h1 id="patrimony-load-error-title" className="mb-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Votre patrimoine n’a pas pu être chargé.</h1>
        <p className="mb-6 max-w-xl text-sm leading-relaxed text-navy-600">Nous ne pouvons pas confirmer la liste de vos biens et dettes. Réessayez avant de modifier l’inventaire.</p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button
          type="button"
          onClick={() => { if (!loading) void loadAssets() }}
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
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 mb-1">
            Cartographie du patrimoine
          </h1>
          <p className="text-navy-500 text-sm">
            Inventoriez biens et dettes pour connaître votre patrimoine net.
          </p>
        </div>
        {canEditFamily && <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <button
            onClick={openDebtForm}
            aria-label="Ajouter une dette"
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 sm:px-4 sm:text-sm"
          >
            <CreditCard size={15} />
            <span className="sm:hidden">Dette</span>
            <span className="hidden sm:inline">Ajouter une dette</span>
          </button>
          <button
            onClick={() => openForm()}
            aria-label="Ajouter un bien"
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-navy-800 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-navy-700 sm:px-4 sm:text-sm"
          >
            <Plus size={15} />
            <span className="sm:hidden">Bien</span>
            <span className="hidden sm:inline">Ajouter un bien</span>
          </button>
        </div>}
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3" role="alert">
          <AlertCircle size={16} className="text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Fermer le message d’erreur"
            className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-red-500 hover:bg-red-100 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Net patrimoine banner */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-navy-500">
            <ArrowUp size={16} className="text-gold-700" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Total actif</span>
          </div>
          <div className="font-serif text-[1.75rem] font-medium leading-none tabular-nums text-navy-950">{fmt(totalActif)}</div>
          <div className="mt-1.5 text-xs text-navy-500">{actifAssets.length} bien{actifAssets.length > 1 ? 's' : ''}</div>
        </div>
        <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2 text-navy-500">
            <ArrowDown size={16} className="text-seal-600" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Total passif</span>
          </div>
          <div className="font-serif text-[1.75rem] font-medium leading-none tabular-nums text-navy-950">−{fmt(totalPassif)}</div>
          <div className="mt-1.5 text-xs text-navy-500">{debtAssets.length} dette{debtAssets.length > 1 ? 's' : ''}</div>
        </div>
        <div className="lf-ink relative overflow-hidden rounded-xl border border-gold-300/25 p-5 text-paper-50 shadow-sm">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-45" aria-hidden="true" />
          <div className="relative mb-2 flex items-center gap-2 text-paper-100/70">
            <Scale size={16} className="text-gold-300" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em]">Patrimoine net</span>
          </div>
          <div className={`relative font-serif text-[1.75rem] font-medium leading-none tabular-nums ${totalNet < 0 ? 'text-seal-200' : 'text-paper-50'}`}>{fmt(totalNet)}</div>
          <div className="relative mt-1.5 text-xs text-paper-100/65">Actif − Passif</div>
        </div>
      </div>

      {/* Category breakdown for actif */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        {actifCategories.map((cat) => {
          const cfg = categoryConfig[cat]
          const Icon = cfg.icon
          const val = byCategoryActif[cat] || 0
          const pct = totalActif > 0 ? ((val / totalActif) * 100).toFixed(0) : 0
          return (
            <div key={cat} className="bg-paper-50 rounded-xl border border-navy-900/10 p-4">
              <div className={`flex items-center gap-1.5 mb-2 ${cfg.color}`}>
                <Icon size={14} />
                <span className="text-xs font-medium">{cfg.label}</span>
              </div>
              <div className="text-lg font-bold text-navy-800">{fmt(val)}</div>
              <div className="text-xs text-navy-500">{pct}% de l'actif</div>
            </div>
          )
        })}
      </div>

      {/* Actif list */}
      <div className="bg-paper-50 rounded-2xl border border-navy-900/10 overflow-hidden mb-6">
        <div className="px-6 py-4 border-b border-navy-900/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowUp size={16} className="text-emerald-500" />
            <h2 className="font-semibold text-navy-800">Actif — Biens</h2>
          </div>
          <span className="text-sm font-medium text-emerald-600">{fmt(totalActif)}</span>
        </div>

        <div className="divide-y divide-navy-100/60">
          {actifAssets.map((asset) => {
            const cfg = categoryConfig[asset.category]
            const Icon = cfg.icon
            return (
              <div key={asset.id} className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-navy-50/30 sm:flex-row sm:items-center sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                <div className={`w-10 h-10 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center flex-shrink-0`}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-navy-800 text-sm">{asset.label}</div>
                  {asset.notes && (
                    <div className="text-xs text-navy-500 mt-0.5">{asset.notes}</div>
                  )}
                </div>
                </div>
                <div className="flex items-center justify-between gap-3 pl-[52px] sm:ml-auto sm:pl-0">
                <div className="text-right flex-shrink-0">
                  <div className="font-semibold text-navy-800">{fmt(asset.value)}</div>
                  <div className="text-xs text-navy-500">
                    {totalActif > 0 ? ((asset.value / totalActif) * 100).toFixed(1) : 0}%
                  </div>
                </div>
                {canEditFamily && <div className="flex items-center gap-1 flex-shrink-0">
                  <button type="button" onClick={() => openForm(asset)} aria-label={`Modifier ${asset.label}`} className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                    <Edit2 size={14} aria-hidden="true" />
                  </button>
                  <ConfirmDeleteAction
                    itemName={asset.label}
                    description="Cette fiche sera retirée de l’inventaire patrimonial partagé. Les estimations déjà sauvegardées ne seront pas modifiées."
                    onConfirm={() => deleteAsset(asset.id)}
                    disabled={deletingId !== null && deletingId !== asset.id}
                    busy={deletingId === asset.id}
                  />
                </div>}
                </div>
              </div>
            )
          })}

          {actifAssets.length === 0 && (
            <div className="px-6 py-12 text-center">
              <Landmark size={32} className="mx-auto text-navy-200 mb-3" />
              <p className="text-navy-500 text-sm">Aucun bien ajouté pour le moment.</p>
              {canEditFamily && <button type="button" onClick={() => openForm()} className="mt-3 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-navy-700 underline underline-offset-2 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">Ajouter votre premier bien</button>}
            </div>
          )}
        </div>
      </div>

      {/* Passif list */}
      <div className="bg-paper-50 rounded-2xl border border-red-100/60 overflow-hidden">
        <div className="px-6 py-4 border-b border-red-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowDown size={16} className="text-red-500" />
            <h2 className="font-semibold text-navy-800">Passif — Dettes & Emprunts</h2>
          </div>
          <span className="text-sm font-medium text-red-600">−{fmt(totalPassif)}</span>
        </div>

        <div className="divide-y divide-navy-100/60">
          {debtAssets.map((asset) => {
            const cfg = categoryConfig[asset.category]
            const Icon = cfg.icon
            return (
              <div key={asset.id} className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-red-50/30 sm:flex-row sm:items-center sm:px-6">
                <div className="flex min-w-0 items-start gap-3">
                <div className={`w-10 h-10 rounded-lg ${cfg.bg} ${cfg.color} flex items-center justify-center flex-shrink-0`}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-navy-800 text-sm">{asset.label}</div>
                  {asset.notes && (
                    <div className="text-xs text-navy-500 mt-0.5">{asset.notes}</div>
                  )}
                </div>
                </div>
                <div className="flex items-center justify-between gap-3 pl-[52px] sm:ml-auto sm:pl-0">
                <div className="text-right flex-shrink-0">
                  <div className="font-semibold text-red-600">−{fmt(asset.value)}</div>
                </div>
                {canEditFamily && <div className="flex items-center gap-1 flex-shrink-0">
                  <button type="button" onClick={() => openForm(asset)} aria-label={`Modifier ${asset.label}`} className="min-h-11 min-w-11 rounded-lg p-2 text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                    <Edit2 size={14} aria-hidden="true" />
                  </button>
                  <ConfirmDeleteAction
                    itemName={asset.label}
                    description="Cette fiche sera retirée de l’inventaire patrimonial partagé. Les estimations déjà sauvegardées ne seront pas modifiées."
                    onConfirm={() => deleteAsset(asset.id)}
                    disabled={deletingId !== null && deletingId !== asset.id}
                    busy={deletingId === asset.id}
                  />
                </div>}
                </div>
              </div>
            )
          })}

          {debtAssets.length === 0 && (
            <div className="px-6 py-8 text-center">
              <CreditCard size={28} className="mx-auto text-navy-200 mb-3" />
              <p className="text-navy-500 text-sm">Aucune dette déclarée.</p>
              {canEditFamily && <button type="button" onClick={openDebtForm} className="mt-3 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-red-700 underline underline-offset-2 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">Ajouter un emprunt ou une dette</button>}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit modal */}
      {canEditFamily && showForm && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="patrimony-form-title"
          onClick={(event) => { if (event.target === event.currentTarget && !submitting) setShowForm(false) }}
        >
          <div ref={formDialogRef} className="flex min-h-full items-start justify-center sm:items-center">
          <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-paper-50 shadow-2xl sm:max-h-[calc(100dvh-2rem)]">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-navy-900/10 bg-paper-50 px-4 py-4 sm:px-6">
              <h3 id="patrimony-form-title" className="font-semibold text-navy-800">
                {editId
                  ? form.category === 'dette' ? 'Modifier la dette' : 'Modifier le bien'
                  : form.category === 'dette' ? 'Ajouter une dette' : 'Ajouter un bien'}
              </h3>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Fermer le formulaire" disabled={submitting} className="min-h-11 min-w-11 rounded-lg text-navy-500 hover:bg-navy-50 hover:text-navy-600 disabled:opacity-50">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={(event) => { event.preventDefault(); void saveAsset() }} className="space-y-4 p-4 sm:p-6">
              {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1.5">Catégorie</label>
                <div className={`grid gap-2 ${form.category === 'dette' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {(form.category === 'dette'
                    ? [debtCategory] as AssetCategory[]
                    : actifCategories
                  ).map((cat) => {
                    const cfg = categoryConfig[cat]
                    const Icon = cfg.icon
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, category: cat }))}
                        aria-pressed={form.category === cat}
                        className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all ${
                          form.category === cat
                            ? cat === 'dette'
                              ? 'border-red-600 bg-red-600 text-white'
                              : 'border-navy-600 bg-navy-800 text-white'
                            : 'border-navy-200 text-navy-600 hover:border-navy-300'
                        }`}
                      >
                        <Icon size={15} />
                        {cfg.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="patrimony-label" className="block text-sm font-medium text-navy-700 mb-1.5">
                  {form.category === 'dette' ? 'Description de la dette' : 'Description du bien'}
                </label>
                <input
                  id="patrimony-label"
                  type="text"
                  required
                  value={form.label}
                  onChange={(e) => { setFormError(''); setForm((f) => ({ ...f, label: e.target.value })) }}
                  placeholder={form.category === 'dette' ? 'Ex : Emprunt immobilier Résidence principale' : 'Ex : Appartement Paris 15e'}
                  className="min-h-11 w-full rounded-lg border border-navy-200 px-4 py-2.5 text-sm focus:border-navy-400 focus:ring-2 focus:ring-navy-500/20"
                />
              </div>

              <div>
                <label htmlFor="patrimony-value" className="block text-sm font-medium text-navy-700 mb-1.5">
                  {form.category === 'dette' ? 'Capital restant dû (€)' : 'Valeur estimée (€)'}
                </label>
                <input
                  id="patrimony-value"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-describedby="patrimony-amount-help"
                  value={form.value}
                  onChange={(e) => { setFormError(''); setForm((f) => ({ ...f, value: e.target.value })) }}
                  placeholder={form.category === 'dette' ? '150 000' : '500 000'}
                  className="min-h-11 w-full rounded-lg border border-navy-200 px-4 py-2.5 text-sm focus:border-navy-400 focus:ring-2 focus:ring-navy-500/20"
                />
                <p id="patrimony-amount-help" className="mt-1 text-xs text-navy-500">Montant en euros. Les espaces et la virgule décimale sont acceptés.</p>
              </div>

              <div>
                <label htmlFor="patrimony-notes" className="block text-sm font-medium text-navy-700 mb-1.5">Notes (optionnel)</label>
                <textarea
                  id="patrimony-notes"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder={form.category === 'dette' ? 'Banque, taux, échéance…' : 'Détails supplémentaires...'}
                  rows={2}
                  className="min-h-20 w-full resize-y rounded-lg border border-navy-200 px-4 py-2.5 text-sm focus:border-navy-400 focus:ring-2 focus:ring-navy-500/20"
                />
              </div>

            <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-navy-900/10 bg-paper-50 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                disabled={submitting}
                className="min-h-11 rounded-lg border border-navy-200 px-4 py-2 text-sm font-medium text-navy-600 hover:bg-navy-50 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`flex min-h-11 items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  form.category === 'dette'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-navy-800 hover:bg-navy-700'
                }`}
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {editId ? 'Enregistrer' : 'Ajouter'}
              </button>
            </div>
            </form>
          </div>
          </div>
        </div>
      )}
    </div>
  )
}
