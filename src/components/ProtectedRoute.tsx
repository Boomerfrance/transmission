import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-navy-50/40">
        <div className="text-center">
          <div className="w-10 h-10 rounded-xl bg-navy-900 flex items-center justify-center mx-auto mb-3">
            <span className="text-white text-[11px] font-semibold tracking-tight">LF</span>
          </div>
          <p className="text-navy-500 text-sm">Chargement...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ from: { pathname: location.pathname, search: location.search, hash: location.hash } }}
      />
    )
  }

  return <Outlet />
}
