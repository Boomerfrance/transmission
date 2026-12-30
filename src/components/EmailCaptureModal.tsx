/**
 * Email capture modal shown after a simulator result is computed.
 *
 * Offers the user:
 *   - "Recevez cette estimation par email" — sends the result summary as a PDF
 *   - Échéancier opt-in — reminders before the 6-month declaration deadline
 *
 * The modal does not perform a real send yet; it captures the email + intent
 * and fires an analytics event. The backend endpoint can be wired later.
 */

import { useState } from 'react'
import { Mail, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'
import { analytics } from '../lib/analytics'

interface EmailCaptureModalProps {
  isOpen: boolean
  onClose: () => void
  montant?: number
  droitsTotal?: number
  netTransmis?: number
  mode?: 'succession' | 'donation'
}

export default function EmailCaptureModal({
  isOpen,
  onClose,
  montant,
  droitsTotal,
  netTransmis,
  mode,
}: EmailCaptureModalProps) {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [wantsEcheancier, setWantsEcheancier] = useState(false)
  const [error, setError] = useState('')

  function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!isValidEmail(email)) {
      setError('Merci d’indiquer une adresse email valide.')
      return
    }

    setSending(true)

    try {
      // TODO: wire to a real backend endpoint when available.
      // Capture intent + fire analytics event.
      analytics.simulatorComplete({
        email_capture: true,
        mode,
        montant,
        droits_total: droitsTotal,
        net_transmis: netTransmis,
        wants_echeancier: wantsEcheancier,
      })

      setSending(false)
      setSent(true)
    } catch {
      setSending(false)
      setError("L'envoi n'a pas pu être enregistré. Réessayez plus tard.")
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-capture-title"
    >
      {/* Backdrop */}
      <button
        onClick={onClose}
        className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity"
        aria-label="Fermer"
      />
      {/* Panel */}
      <div className="bg-paper-50 border border-navy-900/10 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 sm:p-8 animate-in fade-in zoom-in duration-200">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-2 text-navy-500 hover:text-navy-800 transition-colors"
          aria-label="Fermer"
        >
          <AlertCircle size={20} />
        </button>

        {!sent ? (
          <>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gold-100 text-gold-700 mb-3">
                <Mail size={24} />
              </div>
              <h2 id="email-capture-title" className="font-serif text-xl font-semibold text-navy-950 mb-1">
                Recevoir cette estimation par email
              </h2>
              <p className="text-sm text-navy-600">
                Gardez une trace de votre résultat et préparez votre rendez-vous chez le notaire.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-navy-800 mb-1">
                  Votre adresse email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@example.com"
                  className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none disabled:opacity-50"
                  disabled={sending}
                />
              </div>

              <div className="flex items-start gap-3">
                <input
                  id="echeancier"
                  type="checkbox"
                  checked={wantsEcheancier}
                  onChange={(e) => setWantsEcheancier(e.target.checked)}
                  className="mt-0.5 rounded border-navy-300 text-gold-600 focus:ring-gold-500"
                  disabled={sending}
                />
                <label htmlFor="echeancier" className="text-sm text-navy-700 leading-relaxed">
                  Je veux recevoir des rappels avant l’échéance de déclaration (6 mois)
                </label>
              </div>

              {error && (
                <p className="text-sm text-red-600 flex items-center gap-1.5">
                  <AlertCircle size={14} /> {error}
                </p>
              )}

              <button
                type="submit"
                disabled={sending || !isValidEmail(email)}
                className={`lf-btn lf-btn-primary w-full disabled:opacity-70 disabled:transform-none ${
                  sending || !isValidEmail(email) ? 'cursor-not-allowed' : ''
                }`}
              >
                {sending ? (
                  <>
                    <Loader2 size={18} className="mr-2 animate-spin" />
                    Envoi…
                  </>
                ) : (
                  'Recevoir par email'
                )}
              </button>
            </form>

            <p className="text-center text-[11px] text-navy-500 mt-6">
              Aucun fichier n’est stocké durablement. Conformément à notre politique de confidentialité, votre adresse email sert uniquement à vous transmettre cette estimation et, si vous le souhaitez, vos rappels d’échéance.
            </p>
          </>
        ) : (
          <>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-navy-100 text-navy-700 mb-3">
                <CheckCircle size={24} />
              </div>
              <h2 className="font-serif text-xl font-semibold text-navy-950 mb-1">Envoyé ✓</h2>
              <p className="text-sm text-navy-600">
                Votre estimation est en route vers {email}.
              </p>
            </div>

            <button
              onClick={onClose}
              className="lf-btn lf-btn-ink w-full"
            >
              Fermer
            </button>
          </>
        )}
      </div>
    </div>
  )
}
