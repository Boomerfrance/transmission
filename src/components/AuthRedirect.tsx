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
    <div className="mx-auto flex min-h-64 max-w-md flex-col items-center justify-center gap-3 px-5 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900">
        <span className="text-[11px] font-semibold tracking-tight text-white">LF</span>
      </div>
      <h1 className="font-serif text-xl font-bold text-navy-900">{title}</h1>
      {error ? (
        <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <p className="text-sm leading-relaxed text-red-800">{error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700"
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
