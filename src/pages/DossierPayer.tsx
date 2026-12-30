/**
 * Dossier Payer — One-shot payment page for the complete dossier.
 *
 * Route: /dossier-payer (authenticated)
 * Shows pricing, creates a Stripe payment intent, and gates the paid dossier.
 * Runs in simulated mode when STRIPE_SECRET_KEY is not configured.
 */

import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, AlertCircle, CheckCircle2, CreditCard, Mail, ShieldCheck } from 'lucide-react'
import { dossierPayment as dossierPaymentApi } from '../lib/api'
import { analytics } from '../lib/analytics'

const DOSSIER_PRICE_DISPLAY = '59 €'

export default function DossierPayer() {
  const navigate = useNavigate()
  const [status, setStatus] = useState<{
    isPaid: boolean
    priceCents: number
    priceDisplay: string
    stripeConfigured: boolean
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const [paid, setPaid] = useState(false)

  const loadStatus = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await dossierPaymentApi.status()
      setStatus(result)
      if (result.isPaid) setPaid(true)
    } catch {
      setError("Impossible de charger le statut de paiement. Réessayez plus tard.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  // ── Already paid: show confirmation ───────────────────────

  if (paid || (status && status.isPaid)) {
    return (
      <div className="lf-paper min-h-screen flex flex-col items-center justify-center pt-20">
        <div className="text-center max-w-md mx-auto px-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mb-6">
            <CheckCircle2 size={32} />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-navy-950 mb-2">
            Dossier débloqué ✓
          </h1>
          <p className="text-sm text-navy-600 mb-6">
            Votre dossier complet est maintenant accessible. Vous pouvez générer le PDF et partager le lien avec votre notaire.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => navigate('/dossier')}
              className="lf-btn lf-btn-ink min-h-11 px-6"
            >
              Aller au dossier
            </button>
            <button
              onClick={() => navigate('/')}
              className="lf-btn lf-btn-outline-ink min-h-11 px-6"
            >
              Retour à l'accueil
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Loading / error ───────────────────────────────────────

  if (loading) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-navy-600" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="lf-paper min-h-screen flex items-center justify-center pt-20">
        <div className="text-center max-w-md mx-auto">
          <AlertCircle className="mx-auto w-12 h-12 text-red-500 mb-4" />
          <h1 className="font-serif text-3xl font-semibold text-navy-950 mb-2">Erreur</h1>
          <p className="text-sm text-navy-600 mb-6">{error}</p>
          <button
            onClick={loadStatus}
            className="lf-btn lf-btn-outline-ink min-h-10 px-4"
          >
            Réessayer
          </button>
        </div>
      </div>
    )
  }

  if (!status) return null

  // ── Checkout form ─────────────────────────────────────────

  const createPayment = async () => {
    setCreating(true)
    setError('')
    try {
      const result = await dossierPaymentApi.createIntent()
      if (result.simulated) {
        // Simulated mode: already marked as paid, redirect to confirmation
        setPaid(true)
        analytics.echeancierCreated?.({ dossier_paid: true, simulated: true })
        navigate('/dossier-payer')
        return
      }

      // Real Stripe: redirect to Stripe Checkout or use Elements
      // For now, we use Payment Intent + client-side confirmation
      // The user would need @stripe/stripe-js to complete the payment
      setError(
        'Stripe est configuré. Veuillez finaliser le paiement via Stripe Elements (intégration côté client à compléter avec votre clé publique Stripe).'
      )
    } catch {
      setError("Impossible de créer le paiement. Réessayez plus tard.")
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="lf-paper min-h-screen">
      {/* ── Header ── */}
      <header className="border-b border-navy-200/40 bg-white sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-4">
          <div className="flex items-center gap-3">
            <CreditCard size={24} className="text-gold-600" />
            <h1 className="font-serif text-2xl font-semibold text-navy-950">Dossier complet</h1>
          </div>
          <p className="text-sm text-navy-600">
            Achat unique — accès illimité à votre dossier de préparation successorale.
          </p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pb-24">
        {/* ── Pricing card ── */}
        <section className="mb-12 rounded-2xl border border-navy-200/40 bg-white shadow-sm p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-8">
            <div>
              <h2 className="font-serif text-3xl font-semibold text-navy-950 mb-1">
                {DOSSIER_PRICE_DISPLAY}
              </h2>
              <p className="text-sm text-navy-600">
                Paiement unique, pas d'abonnement. Accès illimité à votre dossier.
              </p>
            </div>
            <div className={`flex items-center gap-3 px-4 py-2 rounded-lg font-semibold ${
              status.stripeConfigured
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                : 'bg-amber-50 text-amber-700 border border-amber-100'
            }`}>
              {status.stripeConfigured ? (
                <ShieldCheck size={16} className="mr-1" />
              ) : (
                <Mail size={16} className="mr-1" />
              )}
              <span>
                {status.stripeConfigured ? 'Paiement sécurisé par carte' : 'Mode de test (pas de vrais frais)'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl border border-navy-100 bg-navy-50">
              <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Inclus dans le dossier complet</h3>
              <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
                <li>Inventaire complet du patrimoine (biens, dettes, placements)</li>
                <li>Synthèse familiale et arbre généalogique</li>
                <li>Simulation des droits de succession (barème à jour)</li>
                <li>Checklist de préparation pour le notaire</li>
                <li>État des documents à rassembler</li>
                <li>Échéancier fiscal avec rappels (déclaration 6 mois)</li>
                <li>PDF exportable et partageable avec le notaire</li>
              </ul>
            </div>
            <div className="p-4 rounded-xl border border-navy-100 bg-paper-50">
              <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Ce qui n'est pas inclus</h3>
              <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
                <li>Conseil juridique ou fiscal personnalisé</li>
                <li>Rédaction d'actes notariés</li>
                <li>Optimisation fiscale ou montage patrimonial</li>
                <li>Accompagnement par un notaire (à prévoir séparément)</li>
              </ul>
              <p className="mt-4 text-[11px] text-navy-500 leading-relaxed">
                Ce dossier est un outil de préparation. Il ne remplace pas le conseil d'un notaire ou d'un fiscaliste.
              </p>
            </div>
          </div>
        </section>

        {/* ── Payment button ── */}
        <section className="mb-12">
          <div className="rounded-xl border border-navy-200/40 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-6">Paiement</h2>

            <button
              onClick={createPayment}
              disabled={creating}
              className={`w-full min-h-12 lf-btn lf-btn-ink disabled:opacity-70 disabled:transform-none ${
                creating ? 'cursor-not-allowed' : ''
              }`}
            >
              {creating ? (
                <>
                  <Loader2 size={18} className="mr-2 animate-spin" />
                  Paiement en cours…
                </>
              ) : (
                <>
                  <CreditCard size={18} className="mr-2" />
                  Payer {DOSSIER_PRICE_DISPLAY}
                </>
              )}
            </button>

            {status.stripeConfigured && (
              <p className="mt-4 text-[11px] text-navy-500 text-center">
                Le paiement est traité de manière sécurisée par Stripe. Vos données bancaires ne sont jamais stockées par Transmission.
              </p>
            )}
            {!status.stripeConfigured && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-[11px] text-amber-800">
                  Mode de test activé (STRIPE_SECRET_KEY non configuré). Le paiement est simulé et le dossier est débloqué immédiatement. Configurez Stripe pour accepter de vrais paiements.
                </p>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-4 text-xs text-red-700">{error}</p>
            )}
          </div>
        </section>

        {/* ── Trust / FAQ ── */}
        <section className="mb-8">
          <h2 className="font-serif text-xl font-semibold text-navy-950 mb-4">Questions fréquentes</h2>
          <div className="space-y-3">
            {[
              {
                q: 'Est-ce un abonnement ?',
                a: 'Non. C’est un achat unique. Vous payez une fois et accédez à votre dossier sans limite de temps.',
              },
              {
                q: 'Puis-je partager le dossier avec mon notaire ?',
                a: 'Oui. Une fois payé, vous pouvez générer un lien de partage en lecture seule depuis la page du dossier.',
              },
              {
                q: 'Le prix inclut-il les frais de notaire ?',
                a: 'Non. Les 59 € couvrent l’accès à l’outil de préparation. Les honoraires du notaire sont séparés.',
              },
            ].map((item, i) => (
              <div key={i} className="border-b border-navy-50 pb-3 last:border-0">
                <div className="font-medium text-navy-900 text-sm">{item.q}</div>
                <div className="text-sm text-navy-600 mt-1">{item.a}</div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
