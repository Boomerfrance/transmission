import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'

export default function Signup() {
  const { signup, loading, user, error: authError } = useAuth()
  const navigate = useNavigate()
  const signupStarted = useRef(false)
  const [signupError, setSignupError] = useState<string | null>(null)

  const beginSignup = useCallback(async () => {
    if (signupStarted.current || loading || user) return
    signupStarted.current = true
    setSignupError(null)
    try {
      await signup()
    } catch {
      signupStarted.current = false
      setSignupError('L’inscription n’a pas pu démarrer. Vérifiez votre connexion puis réessayez.')
    }
  }, [loading, signup, user])

  useEffect(() => {
    if (user) {
      navigate('/tableau-de-bord', { replace: true })
    } else if (!loading && !authError) {
      void beginSignup()
    }
  }, [authError, beginSignup, loading, navigate, user])

  const errorMessage = signupError || authError

  return (
    <div className="mx-auto flex min-h-64 max-w-md flex-col items-center justify-center gap-3 px-5 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900">
        <span className="text-[11px] font-semibold tracking-tight text-white">LF</span>
      </div>
      <h1 className="font-serif text-xl font-bold text-navy-900">Créer votre espace famille</h1>
      {errorMessage ? (
        <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <p className="text-sm leading-relaxed text-red-800">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void beginSignup()}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700"
          >
            Réessayer
          </button>
        </div>
      ) : (
        <p className="text-sm text-navy-500" role="status">Redirection vers la page d’inscription…</p>
      )}
    </div>
  )
}
