import { useState, useEffect, useCallback } from 'react'
import { UserPlus, Send, Check, X, Clock, Mail, Users, AlertCircle, Loader2, ArrowRight, Sparkles, RotateCw } from 'lucide-react'
import { invitations as invApi, type Invitation } from '../lib/api'
import { useAuth } from '../lib/AuthContext'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth0 } from '@auth0/auth0-react'

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

const STATUS_LABELS: Record<string, { label: string; color: string; icon: typeof Check }> = {
  pending: { label: 'En attente', color: 'text-amber-600 bg-amber-50 border-amber-200', icon: Clock },
  accepted: { label: 'Acceptée', color: 'text-green-600 bg-green-50 border-green-200', icon: Check },
  declined: { label: 'Refusée', color: 'text-red-600 bg-red-50 border-red-200', icon: X },
  cancelled: { label: 'Annulée', color: 'text-gray-600 bg-gray-50 border-gray-200', icon: X },
}

export default function Invitations() {
  const { refreshFamilyAccess } = useAuth()
  const { getIdTokenClaims } = useAuth0()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedInvitationId = searchParams.get('invitation') || undefined
  const [linkedInvitationToken, setLinkedInvitationToken] = useState<string | undefined>(() => searchParams.get('token') || undefined)
  const [linkedInvitationId, setLinkedInvitationId] = useState<string | null>(null)
  const [sent, setSent] = useState<Invitation[]>([])
  const [received, setReceived] = useState<Invitation[]>([])
  const [canInvite, setCanInvite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [sending, setSending] = useState(false)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const [processingInvitationId, setProcessingInvitationId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [emailNotice, setEmailNotice] = useState('')
  const [acceptedFamilyName, setAcceptedFamilyName] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await invApi.list({ invitationId: requestedInvitationId })
      setSent(data.sent)
      setReceived(data.received)
      setCanInvite(data.canInvite)
      setLinkedInvitationId(data.linkedInvitationId)
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [requestedInvitationId])

  useEffect(() => {
    if (!searchParams.has('token')) return
    setSearchParams(current => {
      current.delete('token')
      return current
    }, { replace: true })
  }, [searchParams, setSearchParams])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (loading || !linkedInvitationId) return
    const invitationCard = document.getElementById(`invitation-${linkedInvitationId}`)
    invitationCard?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    invitationCard?.focus({ preventScroll: true })
  }, [loading, linkedInvitationId, received])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setError('')
    setSuccess('')
    setEmailNotice('')
    setSending(true)

    try {
      const invitation = await invApi.create(email.trim(), role)
      setEmail('')
      if (invitation.emailSent) {
        setSuccess('Invitation créée et courriel pris en charge par le service d’envoi.')
      } else {
        setEmailNotice('Invitation créée, mais le courriel n’a pas pu être envoyé. Elle reste en attente; vous pourrez réessayer depuis la liste ci-dessous.')
      }
      await load()
      if (invitation.emailSent) setTimeout(() => setSuccess(''), 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l\'envoi')
    } finally {
      setSending(false)
    }
  }

  const handleResend = async (id: string) => {
    setResendingId(id)
    setError('')
    setSuccess('')
    setEmailNotice('')
    try {
      await invApi.resend(id)
      setSuccess('Le courriel d’invitation a été pris en charge par le service d’envoi.')
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: unknown) {
      setEmailNotice(err instanceof Error ? err.message : 'Le courriel n’a pas pu être envoyé. Réessayez plus tard.')
    } finally {
      setResendingId(null)
    }
  }

  const handleAccept = async (id: string) => {
    setProcessingInvitationId(id)
    setError('')
    setAcceptedFamilyName(null)
    const familyName = received.find((invitation) => invitation.id === id)?.familyName || 'votre espace familial'
    try {
      let idToken: string | undefined
      if (!linkedInvitationToken) {
        const claims = await getIdTokenClaims()
        idToken = claims?.__raw
      }
      await invApi.accept(id, { token: linkedInvitationToken, idToken })
      await refreshFamilyAccess()
      setSuccess('Invitation acceptée ! Vous avez maintenant accès à l’espace familial.')
      setAcceptedFamilyName(familyName)
      setLinkedInvitationToken(undefined)
      setSearchParams({}, { replace: true })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setProcessingInvitationId(null)
    }
  }

  const handleDecline = async (id: string) => {
    setProcessingInvitationId(id)
    setError('')
    try {
      let idToken: string | undefined
      if (!linkedInvitationToken) {
        const claims = await getIdTokenClaims()
        idToken = claims?.__raw
      }
      await invApi.decline(id, { token: linkedInvitationToken, idToken })
      setLinkedInvitationToken(undefined)
      setSearchParams({}, { replace: true })
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setProcessingInvitationId(null)
    }
  }

  const handleCancel = async (id: string) => {
    setProcessingInvitationId(id)
    setError('')
    try {
      await invApi.cancel(id)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setProcessingInvitationId(null)
    }
  }

  if (loading && !loadError) {
    return <div className="text-center py-12 text-navy-500">Chargement...</div>
  }

  if (loadError) {
    return (
      <section className="mx-auto mt-8 max-w-2xl rounded-2xl border border-amber-200 bg-paper-50 p-6 shadow-sm sm:p-8" role="alert" aria-busy={loading}>
        <h1 className="mb-2 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">Invitations indisponibles</h1>
        <p className="mb-5 text-sm leading-relaxed text-navy-600">L’état des invitations n’a pas pu être chargé. Réessayez avant d’en envoyer une ou de répondre à une invitation.</p>
        {loading && <p className="mb-4 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
        <button type="button" onClick={() => { if (!loading) void load() }} aria-disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 aria-disabled:cursor-wait aria-disabled:opacity-50">{loading ? 'Nouvelle tentative…' : 'Réessayer'}</button>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 flex items-center gap-3">
          <UserPlus className="text-gold-500" size={28} />
          Invitations Famille
        </h1>
        <p className="text-navy-500 mt-1">Partagez votre espace avec votre conjoint(e), vos enfants ou d'autres proches</p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
          <AlertCircle size={18} />
          {error}
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Fermer le message d’erreur"
            className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-red-500 hover:bg-red-100 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700" role="status">
          <Check size={18} />
          {success}
        </div>
      )}
      {emailNotice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900" role="status">
          {emailNotice}
        </div>
      )}

      {acceptedFamilyName && (
        <section className="overflow-hidden rounded-2xl border border-gold-200 bg-gradient-to-br from-gold-50 via-white to-navy-50 p-5 sm:p-6" aria-labelledby="invitation-next-step-heading">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-700" aria-hidden="true"><Sparkles size={18} /></span>
              <div>
                <h2 id="invitation-next-step-heading" className="font-serif text-lg font-semibold text-navy-900">Bienvenue dans « {acceptedFamilyName} »</h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-navy-600">Découvrez les réponses partagées et, si vous le souhaitez, ajoutez votre point de vue personnel dans le Canvas familial.</p>
              </div>
            </div>
            <Link to="/canvas-familial" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
              Ouvrir le Canvas <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {/* Received invitations */}
      {received.length > 0 && (
        <div className="bg-gold-50 border-2 border-gold-200 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-navy-800 mb-4 flex items-center gap-2">
            <Mail className="text-gold-500" size={20} />
            Invitations reçues
          </h2>
          <div className="space-y-3">
            {received.map(inv => (
              <div
                key={inv.id}
                id={`invitation-${inv.id}`}
                tabIndex={linkedInvitationId === inv.id ? -1 : undefined}
                role={linkedInvitationId === inv.id ? 'group' : undefined}
                aria-label={linkedInvitationId === inv.id ? `Invitation de ${inv.inviterName || 'un proche'} pour l’espace familial ${inv.familyName || 'Famille'}` : undefined}
                className={`flex flex-col gap-4 rounded-xl border bg-paper-50 p-4 sm:flex-row sm:items-center sm:justify-between ${linkedInvitationId === inv.id ? 'border-gold-400 ring-2 ring-gold-300' : 'border-gold-200'}`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-navy-800">Espace familial : « {inv.familyName || 'Famille'} »</p>
                  <p className="mt-1 text-xs text-navy-500">Invitation de {inv.inviterName || 'un proche'}</p>
                  <p className="mt-1 text-xs text-navy-500">
                    Rôle : {inv.role === 'editor' ? 'Éditeur' : 'Membre'} • Reçue le {formatDate(inv.createdAt)}
                  </p>
                  <p className="mt-2 max-w-xl text-xs leading-relaxed text-navy-600">
                    {inv.role === 'editor'
                      ? 'Vous pourrez consulter et modifier les informations partagées, gérer les documents et inviter des proches.'
                      : 'Vous pourrez consulter les informations et documents partagés, ajouter votre point de vue personnel au Canvas, sans modifier les réponses communes ni inviter de proches.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAccept(inv.id)}
                    disabled={processingInvitationId !== null}
                    className="flex min-h-11 items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    {processingInvitationId === inv.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                    {processingInvitationId === inv.id ? 'Traitement…' : 'Accepter'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecline(inv.id)}
                    disabled={processingInvitationId !== null}
                    className="flex min-h-11 items-center gap-1.5 rounded-lg border border-navy-200 px-4 py-2 text-sm text-navy-600 transition-colors hover:bg-navy-50 disabled:cursor-wait disabled:opacity-60"
                  >
                    <X size={16} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Send invitation */}
      {canInvite ? <div className="bg-paper-50 rounded-2xl border border-navy-900/10 p-6">
        <h2 className="text-lg font-semibold text-navy-800 mb-4 flex items-center gap-2">
          <Send className="text-navy-500" size={20} />
          Inviter un proche
        </h2>
        <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <div>
            <label htmlFor="invitation-email" className="mb-1.5 block text-sm font-medium text-navy-700">Adresse email</label>
            <input
              id="invitation-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              placeholder="proche@exemple.fr"
              className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-800 outline-none focus:border-navy-400 focus:ring-2 focus:ring-navy-300"
            />
          </div>
          <div>
            <label htmlFor="invitation-role" className="mb-1.5 block text-sm font-medium text-navy-700">Accès</label>
            <select
              id="invitation-role"
              value={role}
              onChange={e => setRole(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-navy-200 px-4 py-2.5 text-sm text-navy-800 focus:ring-2 focus:ring-navy-300"
            >
              <option value="member">Membre</option>
              <option value="editor">Éditeur</option>
            </select>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-navy-500" aria-live="polite">
              {role === 'editor'
                ? 'Peut modifier les informations partagées, gérer les documents et inviter des proches.'
                : 'Peut consulter les informations et documents partagés, ajouter son point de vue personnel au Canvas, sans modifier les réponses communes ni inviter de proches.'}
            </p>
          </div>
          <button
            type="submit"
            disabled={sending}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-800 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-700 disabled:cursor-wait disabled:opacity-50"
          >
            <Send size={16} />
            {sending ? 'Envoi...' : 'Inviter'}
          </button>
        </form>
        <p className="text-xs text-navy-500 mt-3">
          La personne invitée devra créer un compte (ou se connecter) avec cette adresse email pour accepter l'invitation.
        </p>
      </div> : <section className="rounded-2xl border border-navy-900/10 bg-navy-50/60 p-5" aria-labelledby="invitation-access-heading">
        <h2 id="invitation-access-heading" className="text-sm font-semibold text-navy-800">Accès membre</h2>
        <p className="mt-1 text-sm leading-relaxed text-navy-600">Vous pouvez consulter les informations partagées et ajouter votre point de vue personnel au Canvas. Les réponses communes restent non modifiables; seuls le propriétaire et les éditeurs peuvent inviter ou retirer des proches.</p>
      </section>}

      {/* Sent invitations */}
      <div className="bg-paper-50 rounded-2xl border border-navy-900/10 p-6">
        <h2 className="text-lg font-semibold text-navy-800 mb-4 flex items-center gap-2">
          <Users className="text-navy-500" size={20} />
          Invitations envoyées
          {sent.length > 0 && (
            <span className="text-xs bg-navy-100 text-navy-600 px-2 py-0.5 rounded-full">{sent.length}</span>
          )}
        </h2>
        {sent.length === 0 ? (
          <p className="text-sm text-navy-500 text-center py-6">
            Aucune invitation envoyée pour le moment.
          </p>
        ) : (
          <div className="space-y-2">
            {sent.map(inv => {
              const status = STATUS_LABELS[inv.status] || STATUS_LABELS.pending
              const StatusIcon = status.icon
              return (
                <div key={inv.id} className="flex flex-col gap-3 rounded-xl border border-navy-900/10 p-3 hover:bg-navy-50/30 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-navy-100 flex items-center justify-center">
                      <Mail size={16} className="text-navy-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-navy-800">{inv.inviteeEmail}</p>
                      <p className="text-xs text-navy-500">
                        {inv.role === 'editor' ? 'Éditeur' : 'Membre'} • {formatDate(inv.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <span className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border font-medium ${status.color}`}>
                      <StatusIcon size={12} />
                      {status.label}
                    </span>
                    {canInvite && inv.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleResend(inv.id)}
                        disabled={resendingId !== null || sending || processingInvitationId !== null}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-navy-200 bg-paper-50 px-3 text-xs font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:cursor-wait disabled:opacity-60"
                      >
                        {resendingId === inv.id ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <RotateCw size={13} aria-hidden="true" />}
                        {resendingId === inv.id ? 'Envoi…' : 'Renvoyer le courriel'}
                      </button>
                    )}
                    {canInvite && inv.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleCancel(inv.id)}
                        aria-label={`Annuler l’invitation envoyée à ${inv.inviteeEmail}`}
                        disabled={processingInvitationId !== null || resendingId !== null || sending}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-xs text-navy-500 transition-colors hover:bg-red-50 hover:text-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-50"
                        title="Annuler l'invitation"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
