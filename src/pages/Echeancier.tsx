/**
 * Échéancier fiscal — succession declaration deadline tracker.
 *
 * Shows the 6-month declaration countdown from the date of death,
 * lets the family set/update the date, tracks per-member reminders,
 * and marks the declaration as done.
 *
 * Route: /echeancier (authenticated, editor+ for mutations)
 */

import { useState, useEffect, useCallback } from 'react'
import {
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  Edit2,
  Plus,
} from 'lucide-react'
import { echeancier as echeancierApi, type EcheancierData } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { analytics } from '../lib/analytics'

/** Days between date de décès and declaration deadline (French succession law). */
const DECLARATION_DELAY_MONTHS = 6

function formatDateFR(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const target = new Date(iso)
  target.setHours(0, 0, 0, 0)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diff = target.getTime() - now.getTime()
  return Math.ceil(diff / (24 * 60 * 60 * 1000))
}

export default function Echeancier() {
  const { canEditFamily } = useAuth()
  const [data, setData] = useState<EcheancierData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [declaring, setDeclaring] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showDateForm, setShowDateForm] = useState(false)
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [reminderForm, setReminderForm] = useState({
    title: '',
    description: '',
    dueAt: '',
  })
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await echeancierApi.list()
      setData(result)
    } catch {
      setError('Impossible de charger l’échéancier. Réessayez plus tard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const declaration = data?.declaration
  const reminders = data?.reminders || []
  const daysLeft = declaration ? daysUntil(declaration.dateDeclarationLimite) : null
  const isOverdue = daysLeft !== null && daysLeft < 0
  const isDeclared = declaration?.status === 'declaree'

  // ── Actions ──────────────────────────────────────────────────

  async function handleSetDate(dateDece: string) {
    setSaving(true)
    setFormError('')
    try {
      const result = declaration
        ? await echeancierApi.update(declaration.id, { dateDece })
        : await echeancierApi.create({ dateDece })
      setData(result)
      setShowDateForm(false)
      analytics.echeancierCreated({
        date_dece: dateDece,
        declaration_id: result.declaration?.id,
        days_to_deadline: result.declaration ? daysUntil(result.declaration.dateDeclarationLimite) : null,
      })
    } catch {
      setFormError("Impossible d'enregistrer la date de décès. Réessayez plus tard.")
    } finally {
      setSaving(false)
    }
  }

  async function handleMarkDeclared() {
    if (!declaration) return
    setDeclaring(true)
    try {
      const result = await echeancierApi.update(declaration.id, { status: 'declaree' })
      setData(result)
      analytics.echeancierDeclared({
        declaration_id: result.declaration?.id,
        date_declaration_limite: result.declaration?.dateDeclarationLimite,
      })
    } catch {
      setError("Impossible de marquer la déclaration comme effectuée. Réessayez plus tard.")
    } finally {
      setDeclaring(false)
    }
  }

  async function handleAddReminder() {
    if (!declaration) return
    if (!reminderForm.title.trim()) {
      setFormError('Merci de saisir un titre.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const updated = await echeancierApi.update(declaration.id, {
        reminders: [
          ...reminders,
          {
            id: '',
            declarationId: declaration.id,
            familyMemberId: null,
            title: reminderForm.title.trim(),
            description: reminderForm.description.trim() || null,
            dueAt: reminderForm.dueAt || null,
            isCompleted: false,
            completedAt: null,
            completedBy: null,
            sortOrder: reminders.length + 1,
            createdAt: '',
            updatedAt: '',
          },
        ],
      })
      setData(updated)
      setReminderForm({ title: '', description: '', dueAt: '' })
      setShowReminderForm(false)
      analytics.echeancierReminderCompleted({
        declaration_id: declaration.id,
        reminder_title: reminderForm.title.trim(),
      })
    } catch {
      setFormError("Impossible d'ajouter le rappel. Réessayez plus tard.")
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleReminder(reminder: { id: string; isCompleted: boolean }) {
    if (!declaration) return
    const updatedReminders = reminders.map((r) =>
      r.id === reminder.id ? { ...r, isCompleted: !r.isCompleted } : r
    )
    setSaving(true)
    try {
      const result = await echeancierApi.update(declaration.id, {
        reminders: updatedReminders,
      })
      setData(result)
    } catch {
      setError("Impossible de mettre à jour le rappel. Réessayez plus tard.")
    } finally {
      setSaving(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-navy-600" />
      </div>
    )
  }

  if (error && !declaration) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center pt-20">
        <div className="text-center">
          <AlertTriangle className="mx-auto w-10 h-10 text-red-500 mb-3" />
          <h2 className="font-serif text-xl font-semibold text-navy-950 mb-2">Erreur</h2>
          <p className="text-sm text-navy-600">{error}</p>
          <button
            onClick={load}
            className="mt-4 lf-btn lf-btn-outline-ink min-h-10 px-4"
          >
            Réessayer
          </button>
        </div>
      </div>
    )
  }

  const daysLabel = daysLeft === null
    ? 'Aucune date enregistrée'
    : isOverdue
      ? `En retard de ${Math.abs(daysLeft)} jour(s)`
      : daysLeft === 0
        ? 'Échéance aujourd’hui'
        : `J-${daysLeft}`

  return (
    <div className="lf-paper min-h-screen">
      {/* ── Hero: countdown ── */}
      <header className="rounded-2xl border border-navy-200/40 bg-white shadow-sm p-6 sm:p-8 mb-6 max-w-3xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-1">
              Échéancier fiscal
            </h1>
            <p className="text-sm text-navy-600">
              Déclaration de succession — délai légal de {DECLARATION_DELAY_MONTHS} mois après le décès.
            </p>
          </div>

          <div className={`flex items-center gap-3 px-4 py-2 rounded-lg font-semibold ${
            isDeclared
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
              : isOverdue
                ? 'bg-red-50 text-red-700 border border-red-100'
                : daysLeft !== null && daysLeft <= 30
                  ? 'bg-amber-50 text-amber-700 border border-amber-100'
                  : 'bg-navy-50 text-navy-700 border border-navy-100'
          }`}>
            {isDeclared ? (
              <CheckCircle2 size={16} className="mr-1" />
            ) : (
              <Clock size={16} className="mr-1" />
            )}
            <span>{isDeclared ? 'Déclarée' : daysLabel}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:items-end">
          {declaration ? (
            <>
              <p className="text-sm text-navy-600">
                Date de décès : <span className="font-medium text-navy-900">{formatDateFR(declaration.dateDece)}</span>
                &nbsp;·&nbsp;
                Limite : <span className="font-medium text-navy-900">{formatDateFR(declaration.dateDeclarationLimite)}</span>
              </p>
              <div className="flex gap-2">
                {canEditFamily && (
                  <button
                    onClick={() => setShowDateForm(true)}
                    className="lf-btn lf-btn-outline-ink min-h-10 px-3.5 text-sm"
                  >
                    <Edit2 size={14} className="mr-1.5" />
                    Modifier la date
                  </button>
                )}
                {!isDeclared && canEditFamily && (
                  <button
                    onClick={handleMarkDeclared}
                    disabled={declaring}
                    className="lf-btn lf-btn-ink min-h-10 px-4 text-sm disabled:opacity-70 disabled:transform-none"
                  >
                    {declaring ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <CheckCircle2 size={14} className="mr-1.5" />}
                    Marquer déclarée
                  </button>
                )}
              </div>
            </>
          ) : (
            canEditFamily && (
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <input
                  type="date"
                  className="flex-1 rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
                  id="echeancier-date-input"
                />
                <button
                  onClick={() => {
                    const el = document.getElementById('echeancier-date-input')
                    if (el && (el as HTMLInputElement).value) {
                      handleSetDate((el as HTMLInputElement).value)
                    } else {
                      setFormError('Merci de choisir une date.')
                    }
                  }}
                  className="lf-btn lf-btn-ink min-h-10 px-5 text-sm"
                >
                  Déclarer le décès
                </button>
              </div>
            ))}
          </div>
      </header>

      {!declaration && canEditFamily && (
        <div className="max-w-3xl mx-auto mb-6 bg-amber-50 border border-amber-100 rounded-xl p-5">
          <p className="text-sm text-amber-800 leading-relaxed">
            Aucun échéancier n’est encore enregistré pour votre famille. Saisissez la date de décès pour démarrer le compte à rebours vers la déclaration de succession (6 mois).
          </p>
        </div>
      )}

      {/* ── Reminders ── */}
      {declaration && (
        <section className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-2xl font-semibold text-navy-950">Rappels et tâches</h2>
            {canEditFamily && (
              <button
                onClick={() => setShowReminderForm(true)}
                className="lf-btn lf-btn-outline-ink min-h-10 px-3.5 text-sm"
              >
                <Plus size={14} className="mr-1.5" />
                Ajouter un rappel
              </button>
            )}
          </div>

          <div className="space-y-3">
            {reminders.length === 0 ? (
              <p className="text-sm text-navy-500 text-center py-6">
                Aucun rappel configuré. Ajoutez des tâches à accomplir avant l’échéance.
              </p>
            ) : (
              reminders.map((reminder) => (
                <div
                  key={reminder.id}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                    reminder.isCompleted
                      ? 'bg-emerald-50 border-emerald-100'
                      : 'bg-white border-navy-100 hover:border-navy-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={reminder.isCompleted}
                    onChange={() => handleToggleReminder({ id: reminder.id, isCompleted: reminder.isCompleted })}
                    disabled={isDeclared}
                    className="mt-0.5 rounded border-navy-300 text-gold-600 focus:ring-gold-500 disabled:opacity-50"
                  />
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${reminder.isCompleted ? 'line-through text-navy-400' : 'text-navy-800'}`}>
                      {reminder.title}
                    </div>
                    {reminder.description && (
                      <p className="text-[11px] text-navy-500 mt-0.5">{reminder.description}</p>
                    )}
                    {reminder.dueAt && (
                      <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                        <Calendar size={12} className="text-navy-400" />
                        <span className={`font-semibold ${isOverdue ? 'text-red-600' : 'text-navy-500'}`}>
                          Échéance : {formatDateFR(reminder.dueAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Reminder form */}
          {showReminderForm && canEditFamily && (
            <div className="mt-4 rounded-xl border border-navy-200/40 bg-white p-4 sm:p-6 shadow-sm">
              <h3 className="font-serif text-lg font-semibold text-navy-950 mb-3">Nouveau rappel</h3>
              <form onSubmit={(e) => { e.preventDefault(); handleAddReminder() }} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-navy-700 mb-1">Titre</label>
                  <input
                    type="text"
                    value={reminderForm.title}
                    onChange={(e) => setReminderForm({ ...reminderForm, title: e.target.value })}
                    placeholder="Ex. Contacter le notaire"
                    className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-700 mb-1">Description (optionnel)</label>
                  <input
                    type="text"
                    value={reminderForm.description}
                    onChange={(e) => setReminderForm({ ...reminderForm, description: e.target.value })}
                    placeholder="Détails de la tâche…"
                    className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy-700 mb-1">Échéance (optionnel)</label>
                  <input
                    type="date"
                    value={reminderForm.dueAt}
                    onChange={(e) => setReminderForm({ ...reminderForm, dueAt: e.target.value })}
                    className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
                  />
                </div>
                {formError && (
                  <p className="text-sm text-red-600">{formError}</p>
                )}
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => { setShowReminderForm(false); setFormError('') }}
                    className="lf-btn lf-btn-outline-ink min-h-9 px-3 text-xs"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="lf-btn lf-btn-ink min-h-9 px-3.5 text-xs disabled:opacity-70 disabled:transform-none"
                  >
                    {saving ? <Loader2 size={13} className="mr-1 animate-spin" /> : <Mail size={13} className="mr-1" />}
                    Ajouter
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      )}

      {/* Date edit form */}
      {showDateForm && canEditFamily && declaration && (
        <div className="max-w-md mx-auto mt-6 rounded-xl border border-navy-200/40 bg-white p-6 sm:p-8 shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-navy-950 mb-4">Modifier la date de décès</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const el = e.currentTarget.elements.namedItem('date') as HTMLInputElement | null
              if (el?.value) handleSetDate(el.value)
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-navy-700 mb-1">Date de décès</label>
              <input
                type="date"
                name="date"
                defaultValue={declaration.dateDece.slice(0, 10)}
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
            </div>
            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 mt-4">
              <button
                type="button"
                onClick={() => { setShowDateForm(false); setFormError('') }}
                className="lf-btn lf-btn-outline-ink min-h-10 px-4 text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="lf-btn lf-btn-ink min-h-10 px-5 text-sm disabled:opacity-70 disabled:transform-none"
              >
                {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      <p className="text-center text-[11px] text-navy-500 mt-8 max-w-2xl mx-auto">
        L’échéance légale de déclaration de succession est de 6 mois à compter du date de décès (12 mois en outre-mer). Passé ce délai, des intérêts de retard et des majorations peuvent s’appliquer. Ce suivi ne remplace pas le conseil d’un notaire.
      </p>
    </div>
  )
}
