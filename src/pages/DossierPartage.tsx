/**
 * Dossier Partage — Public read-only view for notaries.
 *
 * Accessible via an unguessable token (no authentication required).
 * Renders the full dossier: family, members, assets, documents,
 * checklist, succession scenarios, and échéancier.
 */

import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, AlertCircle, Printer, Clock, CheckCircle2, FileText, Users, Landmark, ShieldCheck } from 'lucide-react'
import { dossierShare, type DossierShareData } from '../lib/api'
import { fmtEUR } from '../lib/tax-engine'

interface ShareMember {
  id: string
  name: string
  relationship: string
  birthYear: number | null
}

interface ShareAsset {
  id: string
  name: string
  category: string
  status: string
}

interface ShareDocument {
  id: string
  name: string
  category: string
  status: string
}

interface ShareChecklistItem {
  id: string
  title: string
  category: string
  isCompleted: boolean
}

interface ShareScenario {
  id: string
  name: string
  snapshot: unknown
}

export default function DossierPartage() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<DossierShareData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    setLoading(true)
    setError('')
    dossierShare
      .fetchPublic(token)
      .then((result) => {
        setData(result)
        setLoading(false)
      })
      .catch(() => {
        setError("Impossible de charger le dossier partagé. Le lien peut être invalide ou expiré.")
        setLoading(false)
      })
  }, [token])

  if (loading) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-navy-600" />
          <p className="text-sm text-navy-600">Chargement du dossier partagé…</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center pt-20">
        <div className="text-center max-w-md mx-auto">
          <AlertCircle className="mx-auto w-12 h-12 text-red-500 mb-4" />
          <h1 className="font-serif text-3xl font-semibold text-navy-950 mb-2">Dossier introuvable</h1>
          <p className="text-sm text-navy-600 mb-6">{error || 'Le lien de partage est invalide ou a expiré.'}</p>
        </div>
      </div>
    )
  }

  const { share, data: d } = data
  const members = d.members as ShareMember[]
  const assets = d.assets as ShareAsset[]
  const documents = d.documents as ShareDocument[]
  const checklistItems = d.checklistItems as ShareChecklistItem[]
  const scenarios = d.successionScenarios as ShareScenario[]

  return (
    <div className="lf-paper min-h-screen">
      {/* ── Header ── */}
      <header className="border-b border-navy-200/40 bg-white sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl font-semibold text-navy-950 mb-1">
                {share.title || 'Dossier de préparation successorale'}
              </h1>
              <p className="text-sm text-navy-600">
                Dossier partagé en lecture seule — {d.family.name}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                data.share.expiresAt && new Date(data.share.expiresAt) < new Date()
                  ? 'bg-red-50 text-red-700 border border-red-100'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
              }`}>
                <ShieldCheck size={14} className="text-current" />
                {data.share.expiresAt && new Date(data.share.expiresAt) < new Date()
                  ? 'Expiré'
                  : 'Actif'}
              </span>
              <button
                onClick={() => window.print()}
                className="lf-btn lf-btn-outline-ink min-h-10 px-4 text-sm"
              >
                <Printer size={16} className="mr-1.5" />
                Imprimer le dossier
              </button>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4 text-xs text-navy-500">
            <span>Généré le {new Date(share.createdAt).toLocaleDateString('fr-FR')}</span>
            <span className="w-px h-3 bg-navy-200" />
            <span>Accès : {data.share.accessCount ? data.share.accessCount : 0} consultation(s)</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 sm:px-8 pb-24">
        {/* ── Famille ── */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-4">
            <Users size={20} className="text-navy-600" />
            <h2 className="font-serif text-2xl font-semibold text-navy-950">Famille</h2>
          </div>
          <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-lg border border-navy-100 bg-navy-50">
                <div className="text-[11px] font-semibold text-navy-600 uppercase tracking-wider mb-1">Nom de famille</div>
                <div className="text-sm font-medium text-navy-900">{d.family.name}</div>
              </div>
              <div className="p-4 rounded-lg border border-navy-100 bg-navy-50">
                <div className="text-[11px] font-semibold text-navy-600 uppercase tracking-wider mb-1">Membres</div>
                <div className="text-sm font-medium text-navy-900">{members.length}</div>
              </div>
              <div className="p-4 rounded-lg border border-navy-100 bg-navy-50">
                <div className="text-[11px] font-semibold text-navy-600 uppercase tracking-wider mb-1">Référence</div>
                <div className="text-sm font-medium text-navy-900">
                  {d.family.referencePersonNeedsReview ? 'À vérifier' : 'Défini'}
                </div>
              </div>
            </div>

            <h3 className="font-serif text-lg font-semibold text-navy-950 mb-3">Membres de la famille</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-navy-800">
                <thead>
                  <tr className="border-b border-navy-100 bg-paper-50">
                    <th className="px-4 py-3 font-semibold text-navy-700">Nom</th>
                    <th className="px-4 py-3 font-semibold text-navy-700">Lien de parenté</th>
                    <th className="px-4 py-3 font-semibold text-navy-700 text-right">Année naissance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {members.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-navy-500">
                        Aucun membre enregistré.
                      </td>
                    </tr>
                  ) : (
                    members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3">{m.name}</td>
                        <td className="px-4 py-3">{m.relationship}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {m.birthYear ?? '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Patrimoine ── */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-4">
            <Landmark size={20} className="text-navy-600" />
            <h2 className="font-serif text-2xl font-semibold text-navy-950">Patrimoine</h2>
          </div>
          <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
            {assets.length === 0 ? (
              <p className="text-sm text-navy-500 text-center py-6">Aucun bien enregistré.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-navy-800">
                  <thead>
                    <tr className="border-b border-navy-100 bg-paper-50">
                      <th className="px-4 py-3 font-semibold text-navy-700">Bien</th>
                      <th className="px-4 py-3 font-semibold text-navy-700">Catégorie</th>
                      <th className="px-4 py-3 font-semibold text-navy-700 text-right">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-100">
                    {assets.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3">{a.name}</td>
                        <td className="px-4 py-3">{a.category}</td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            a.status === 'a_fournir'
                              ? 'border-navy-100 bg-navy-50 text-navy-600'
                              : 'border-emerald-100 bg-emerald-50 text-emerald-600'
                          }">
                            {a.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* ── Documents ── */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={20} className="text-navy-600" />
            <h2 className="font-serif text-2xl font-semibold text-navy-950">Documents</h2>
          </div>
          <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
            {documents.length === 0 ? (
              <p className="text-sm text-navy-500 text-center py-6">Aucun document déposé.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-navy-800">
                  <thead>
                    <tr className="border-b border-navy-100 bg-paper-50">
                      <th className="px-4 py-3 font-semibold text-navy-700">Document</th>
                      <th className="px-4 py-3 font-semibold text-navy-700">Catégorie</th>
                      <th className="px-4 py-3 font-semibold text-navy-700 text-right">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-100">
                    {documents.map((doc) => (
                      <tr key={doc.id}>
                        <td className="px-4 py-3">{doc.name}</td>
                        <td className="px-4 py-3">{doc.category}</td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            doc.status === 'a_fournir'
                              ? 'border-navy-100 bg-navy-50 text-navy-600'
                              : 'border-emerald-100 bg-emerald-50 text-emerald-600'
                          }">
                            {doc.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* ── Checklist ── */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 size={20} className="text-navy-600" />
            <h2 className="font-serif text-2xl font-semibold text-navy-950">Checklist de préparation</h2>
          </div>
          <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
            {checklistItems.length === 0 ? (
              <p className="text-sm text-navy-500 text-center py-6">Aucune tâche configurée.</p>
            ) : (
              <div className="space-y-2">
                {checklistItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg border ${
                      item.isCompleted
                        ? 'bg-emerald-50 border-emerald-100'
                        : 'bg-white border-navy-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.isCompleted}
                      disabled
                      className="rounded border-navy-300 text-gold-600 focus:ring-gold-500"
                    />
                    <span className={`text-sm ${item.isCompleted ? 'line-through text-navy-400' : 'text-navy-800'}`}>
                      {item.title}
                    </span>
                    <span className={`ml-auto text-[10px] font-semibold text-navy-500 uppercase tracking-wider ${item.category}`}>
                      {item.category}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Scénarios de succession ── */}
        {scenarios.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center gap-2 mb-4">
              <FileText size={20} className="text-navy-600" />
              <h2 className="font-serif text-2xl font-semibold text-navy-950">Scénarios de succession simulés</h2>
            </div>
            <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
              {scenarios.map((s) => {
                const snap = s.snapshot as { result?: { totalDroits?: number; heirs?: Array<{ label: string; droitsTotal: number }> } } | null
                const totalDroits = snap?.result?.totalDroits
                return (
                  <div key={s.id} className="border-b border-navy-50 pb-4 mb-4 last:border-0 last:mb-0">
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-medium text-navy-900">{s.name}</div>
                      {totalDroits !== null && totalDroits !== undefined && (
                        <div className="font-serif text-lg font-semibold text-navy-900 tabular-nums">{fmtEUR(totalDroits)}</div>
                      )}
                    </div>
                    {snap?.result?.heirs && snap.result.heirs.length > 0 && (
                      <ul className="text-sm text-navy-700 space-y-1 list-disc list-inside">
                        {snap.result.heirs.map((h, i) => (
                          <li key={i}>
                            {h.label}: {fmtEUR(h.droitsTotal)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              )}
            </div>
          </section>
        )}

        {/* ── Échéancier ── */}
        {d.echeancier && (
          <section className="mb-12">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={20} className="text-navy-600" />
              <h2 className="font-serif text-2xl font-semibold text-navy-950">Échéancier fiscal</h2>
            </div>
            <div className="rounded-xl border border-navy-200/40 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-sm font-semibold text-navy-900">Date de décès</div>
                  <div className="text-sm text-navy-600">{new Date(d.echeancier.dateDece).toLocaleDateString('fr-FR')}</div>
                </div>
                <div>
                  <div className="text-sm font-semibold text-navy-900">Limite de déclaration</div>
                  <div className="text-sm text-navy-600">{new Date(d.echeancier.dateDeclarationLimite).toLocaleDateString('fr-FR')}</div>
                </div>
                <div className={`px-3 py-1 rounded text-[10px] font-semibold border ${
                  d.echeancier.status === 'en_retard'
                    ? 'border-red-100 bg-red-50 text-red-700'
                    : d.echeancier.status === 'declaree'
                      ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                      : 'border-navy-100 bg-navy-50 text-navy-700'
                }`}>
                  {d.echeancier.status === 'en_cours' ? 'En cours' : d.echeancier.status === 'declaree' ? 'Déclaré' : 'En retard'}
                </div>
              </div>
              {d.echeancierReminders.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-serif text-lg font-semibold text-navy-950 mb-3">Rappels et tâches</h3>
                  <div className="space-y-2">
                    {d.echeancierReminders.map((r) => (
                      <div
                        key={r.id}
                        className={`flex items-start gap-3 px-4 py-2.5 rounded-lg border ${
                          r.isCompleted
                            ? 'bg-emerald-50 border-emerald-100'
                            : 'bg-white border-navy-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={r.isCompleted}
                          disabled
                          className="mt-0.5 rounded border-navy-300 text-gold-600"
                        />
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm ${r.isCompleted ? 'line-through text-navy-400' : 'text-navy-800'}`}>
                            {r.title}
                          </div>
                          {r.description && (
                            <p className="text-[11px] text-navy-500 mt-0.5">{r.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        <p className="text-center text-[11px] text-navy-500 mt-12 max-w-2xl mx-auto">
          Ce dossier est partagé en lecture seule à des fins de préparation successorale. Il ne constitue pas un acte juridique ni un conseil fiscal. Vérifiez toutes les informations avec un notaire.
        </p>
      </main>
    </div>
  )
}
