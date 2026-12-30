import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'

interface AuthRedirectProps {
  title: string
  pendingMessage: string
  redirectAuthenticated?: boolean
}

export default function AuthRedirect({ title, pendingMessage, redirectAuthenticated = true }: AuthRedirectProps) {
  const { login, loading, error, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const loginStarted = useRef(false)
  const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
  const returnTo = from?.pathname
    ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
    : '/tableau-de-bord'

  const beginLogin = useCallback(async () => {
    if (loginStarted.current || loading || (redirectAuthenticated && user)) return
    loginStarted.current = true
    await login(returnTo)
  }, [loading, login, redirectAuthenticated, returnTo, user])

  useEffect(() => {
    if (redirectAuthenticated && user) {
      navigate('/tableau-de-bord', { replace: true })
    } else if (!loading && !error) {
      void beginLogin()
    }
  }, [beginLogin, error, loading, navigate, redirectAuthenticated, user])

  const retry = () => {
    loginStarted.current = false
    void beginLogin()
  }

  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">Espace famille</p>
      <h1 className="font-serif text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950">{title}</h1>
      {error ? (
        <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <p className="text-sm leading-relaxed text-red-800">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="lf-btn lf-btn-ink mt-4 px-4 text-[13px]"
          >
            Réessayer
          </button>
        </div>
      ) : (
        <p className="text-sm text-navy-500" role="status">{pendingMessage}</p>
      )}
    </div>
  )
}
