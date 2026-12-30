import { Outlet, Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { BrandLockup } from './BrandMark'

export default function AuthLayout() {
  return (
    <div className="lf-ink relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-12 text-paper-50">
      <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-50" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -right-32 top-16 h-[26rem] w-[26rem] rounded-full border border-gold-300/15"
        aria-hidden="true"
      />
      <div className="relative mb-8">
        <BrandLockup tone="cream" size="md" subtitle="Préparer avant de décider" />
      </div>

      <div className="lf-focus-dark relative w-full max-w-md rounded-2xl border border-gold-300/25 bg-paper-50 p-7 text-navy-900 shadow-[0_40px_90px_-32px_rgba(0,0,0,0.65)] sm:p-9">
        <div className="pointer-events-none absolute inset-0 rounded-2xl lf-paper-lines opacity-40" aria-hidden="true" />
        <div className="relative">
          <Outlet />
        </div>
      </div>

      <div className="relative mt-7 flex flex-col items-center gap-3 text-center">
        <p className="inline-flex items-center gap-2 text-xs text-paper-200/60">
          <ShieldCheck size={14} className="text-gold-300" aria-hidden="true" />
          Connexion sécurisée · estimations indicatives
        </p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-paper-100/70 transition-colors hover:text-paper-50"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Retour à l’accueil
        </Link>
      </div>
    </div>
  )
}
