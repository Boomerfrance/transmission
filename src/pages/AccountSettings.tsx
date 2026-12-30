import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth0 } from '@auth0/auth0-react'
import { AlertTriangle, Download, ShieldCheck } from 'lucide-react'
import { useAuth } from '../lib/AuthContext'
import { auth as authApi, family as familyApi } from '../lib/api'

export default function AccountSettings() {
  const { user, logout, refreshFamilyAccess } = useAuth()
  const { getIdTokenClaims, loginWithRedirect } = useAuth0()
  const navigate = useNavigate()
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [authProvider, setAuthProvider] = useState<'auth0' | 'password' | null>(null)
  const [accessMembers, setAccessMembers] = useState<{ userId: string; name: string; email: string; role: string }[]>([])
  const [targetUserId, setTargetUserId] = useState('')
  const [transferPassword, setTransferPassword] = useState('')
  const [transferError, setTransferError] = useState('')
  const [transferSuccess, setTransferSuccess] = useState('')
  const [transferring, setTransferring] = useState(false)

  useEffect(() => {
    authApi.me().then(({ user: currentUser }) => {
      setAuthProvider(currentUser.authProvider || 'password')
      familyApi.listAccessMembers().then(setAccessMembers).catch(() => setAccessMembers([]))
    }).catch(() => {
      setError('Impossible de vérifier le mode de connexion du compte.')
      setAuthProvider(null)
    })
  }, [])

  async function handleTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!targetUserId) return
    setTransferError('')
    setTransferSuccess('')
    setTransferring(true)
    try {
      let idToken: string | undefined
      if (authProvider === 'auth0') {
        const claims = await getIdTokenClaims()
        const authTime = typeof claims?.auth_time === 'number' ? claims.auth_time : Infinity
        const age = authTime === Infinity ? Infinity : Date.now() / 1000 - authTime
        if (age < 0 || age > 300) {
          await loginWithRedirect({ authorizationParams: { prompt: 'login', max_age: '0' }, appState: { returnTo: '/compte' } })
          return
        }
        idToken = claims?.__raw
      }
      await authApi.transferOwnership({ targetUserId, password: transferPassword || undefined, idToken })
      setTransferSuccess('La propriété a été transférée. Votre accès éditeur est conservé.')
      await refreshFamilyAccess()
      setAccessMembers([])
      setTransferPassword('')
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : 'Le transfert a échoué. Réessayez.')
    } finally {
      setTransferring(false)
    }
  }

  async function handleExport() {
    setError('')
    setExporting(true)
    try {
      const data = await authApi.exportData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `legue-facile-donnees-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'L’export a échoué. Réessayez.')
    } finally {
      setExporting(false)
    }
  }

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || confirmationEmail !== user.email) return
    setError('')
    setSubmitting(true)
    try {
      let idToken: string | undefined
      if (authProvider === 'auth0') {
        const claims = await getIdTokenClaims()
        const authTime = typeof claims?.auth_time === 'number' ? claims.auth_time : Infinity
        const authenticationAge = authTime === Infinity ? Infinity : Date.now() / 1000 - authTime
        if (authenticationAge < 0 || authenticationAge > 300) {
          await loginWithRedirect({
            authorizationParams: { prompt: 'login', max_age: '0' },
            appState: { returnTo: '/compte' },
          })
          return
        }
        idToken = claims?.__raw
      }
      await authApi.deleteAccount({ confirmationEmail, password: password || undefined, idToken })
      logout()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La suppression a échoué. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="font-serif text-[2rem] sm:text-[2.5rem] font-medium leading-tight tracking-[-0.03em] text-navy-950 mb-2">Compte et données</h1>
      <p className="text-sm text-navy-500 mb-8">Consultez les données de votre espace et gérez votre compte.</p>

      <section className="rounded-2xl border border-navy-900/10 bg-paper-50 p-6 mb-6">
        <div className="flex gap-3">
          <ShieldCheck className="text-navy-600 shrink-0" size={20} />
          <div>
            <h2 className="font-semibold text-navy-800">Vos données</h2>
            <p className="text-sm text-navy-600 mt-1">
              Téléchargez une copie JSON de vos données de compte et de l’espace familial auquel vous avez accès, ou le dossier PDF de préparation.
              Les pièces jointes restent téléchargeables séparément depuis Documents.
              La suppression de votre compte efface vos conversations et notifications personnelles. Si vous êtes membre invité, vos contributions
              communes, dont vos points de vue Canvas personnels, restent dans l’espace familial sans attribution à votre compte. Le JSON comprend les réponses personnelles du Canvas.
            </p>
            <div className="flex flex-wrap gap-3 mt-4">
              <button type="button" onClick={handleExport} disabled={exporting} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-navy-200 px-3 py-2 text-sm font-medium text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-50">
                <Download size={15} /> {exporting ? 'Préparation…' : 'Télécharger mes données JSON'}
              </button>
              <Link to="/dossier" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-navy-200 px-3 py-2 text-sm font-medium text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">
                Ouvrir le dossier PDF
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-red-200 bg-paper-50 p-6">
        <div className="flex gap-3 mb-4">
          <AlertTriangle className="text-red-600 shrink-0" size={20} />
          <div>
            <h2 className="font-semibold text-red-800">Supprimer le compte</h2>
            <p className="text-sm text-navy-600 mt-1">
              Cette action supprime votre compte et les données de l’espace familial quand vous en êtes le seul membre. Si vous êtes propriétaire d’un espace partagé, transférez d’abord la propriété ou retirez les autres membres.
            </p>
            <p className="text-sm text-navy-600 mt-2">
              La suppression retire ces données des systèmes actifs de Lègue Facile. Des copies de sauvegarde gérées par nos fournisseurs peuvent subsister pendant leur durée de conservation; nous ne pouvons pas les supprimer directement ni garantir leur effacement immédiat.
            </p>
          </div>
        </div>

        <form onSubmit={handleDelete} className="space-y-4">
          <label className="block text-sm font-medium text-navy-700">
            Pour confirmer, saisissez exactement <span className="font-semibold">{user?.email}</span>
            <input
              type="email"
              value={confirmationEmail}
              onChange={(event) => setConfirmationEmail(event.target.value)}
              autoComplete="email"
              required
              className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-700"
            />
          </label>
          {authProvider === 'password' && (
            <label className="block text-sm font-medium text-navy-700">
              Mot de passe actuel
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
                className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-red-700"
              />
            </label>
          )}
          {authProvider === 'auth0' && <p className="text-xs text-navy-500">Une nouvelle vérification Auth0 sera demandée si nécessaire.</p>}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={submitting || authProvider === null || !user || confirmationEmail !== user.email}
            className="min-h-11 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Suppression…' : 'Supprimer mon compte'}
          </button>
        </form>
      </section>

      {accessMembers.length > 0 && (
        <section className="rounded-2xl border border-navy-900/10 bg-paper-50 p-6 mt-6">
          <h2 className="font-semibold text-navy-800">Transférer la propriété</h2>
        <p className="text-sm text-navy-600 mt-1">Le nouveau propriétaire prendra le contrôle de l’espace et votre accès sera conservé avec le rôle éditeur. La personne de référence de l’arbre reste la même après le transfert; les liens de parenté restent donc rattachés à cette personne.</p>
          <form onSubmit={handleTransfer} className="space-y-4 mt-4">
            <label className="block text-sm font-medium text-navy-700">
              Nouveau propriétaire
              <select value={targetUserId} onChange={(event) => setTargetUserId(event.target.value)} required className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy-700">
                <option value="">Sélectionner un membre…</option>
                {accessMembers.map((member) => <option key={member.userId} value={member.userId}>{member.name} — {member.email}</option>)}
              </select>
            </label>
            {authProvider === 'password' && (
              <label className="block text-sm font-medium text-navy-700">
                Mot de passe actuel
                <input type="password" value={transferPassword} onChange={(event) => setTransferPassword(event.target.value)} autoComplete="current-password" required className="mt-1.5 min-h-11 w-full rounded-lg border border-navy-200 px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-navy-700" />
              </label>
            )}
            {authProvider === 'auth0' && <p className="text-xs text-navy-500">Une nouvelle vérification Auth0 sera demandée si nécessaire.</p>}
            {transferError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{transferError}</p>}
            <button type="submit" disabled={transferring || !targetUserId || authProvider === null} className="min-h-11 rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:cursor-not-allowed disabled:opacity-50">
              {transferring ? 'Transfert…' : 'Transférer la propriété'}
            </button>
          </form>
        </section>
      )}
      {transferSuccess && (
        <p role="status" className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          {transferSuccess}{' '}
          <Link to="/arbre-familial" className="font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800">
            Voir la personne de référence dans l’arbre familial.
          </Link>
        </p>
      )}
    </div>
  )
}
