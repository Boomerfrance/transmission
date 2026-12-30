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
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-700">Espace famille</p>
      <h1 className="font-serif text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950">
        Créer votre espace famille
      </h1>
      {errorMessage ? (
        <div className="w-full rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <p className="text-sm leading-relaxed text-red-800">{errorMessage}</p>
          <button
            type="button"
            onClick={() => void beginSignup()}
            className="lf-btn lf-btn-ink mt-4 px-4 text-[13px]"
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
