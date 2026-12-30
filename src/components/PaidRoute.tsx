/**
 * PaidRoute — Wrapper that gates access to paid routes.
 *
 * Checks dossier payment status via the API. If the family hasn't paid,
 * redirects to /dossier-payer. While loading, shows a spinner.
 *
 * Usage: <PaidRoute><ExportDossier /></PaidRoute>
 */

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { dossierPayment } from '../lib/api'

export default function PaidRoute() {
  const location = useLocation()
  const [status, setStatus] = useState<{ isPaid: boolean } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      try {
        const result = await dossierPayment.status()
        if (!cancelled) {
          setStatus(result)
          setLoading(false)
        }
      } catch {
        if (!cancelled) setLoading(false)
      }
    }
    check()
    return () => { cancelled = true }
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-navy-600 mb-3" />
          <p className="text-sm text-navy-600">Vérification de l'accès au dossier…</p>
        </div>
      </div>
    )
  }

  if (status && !status.isPaid) {
    return (
      <Navigate to="/dossier-payer" replace state={{ from: location }} />
    )
  }

  return <Outlet />
}
