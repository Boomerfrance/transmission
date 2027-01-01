import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { BrandLockup } from './BrandMark'

export default function PublicFooter() {
  return (
    <footer className="lf-ink relative overflow-hidden border-t border-paper-50/10 pb-10 pt-16 text-paper-100">
      <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-60" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 border-b border-paper-50/10 pb-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] md:items-start">
          <div className="max-w-md">
            <BrandLockup tone="cream" size="md" subtitle="Préparer avant de décider" />
            <p className="mt-5 text-sm leading-6 text-paper-200/65">
              Un espace pour rassembler les informations de votre famille, comprendre les montants en jeu et préparer
              un dossier à relire avec votre notaire.
            </p>
            <p className="mt-4 text-sm leading-6 text-paper-200/65">
              Lègue Facile fournit des estimations et des informations générales. La plateforme ne constitue pas un
              conseil juridique, fiscal ou financier personnalisé.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300/80">Préparer</p>
              <ul className="mt-4 space-y-1">
                <li>
                  <Link to="/simulateur" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    Simulateur
                  </Link>
                </li>
                <li>
                  <Link to="/comparateur" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    Comparateur « Et si… ? »
                  </Link>
                </li>
                <li>
                  <Link to="/inscription" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    Créer mon espace
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    Blog & FAQ
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300/80">Informations</p>
              <ul className="mt-4 space-y-1">
                <li>
                  <Link to="/mentions-legales?tab=mentions" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    Mentions légales
                  </Link>
                </li>
                <li>
                  <Link to="/mentions-legales?tab=cgu" className="inline-flex min-h-11 items-center text-paper-100/75 transition-colors hover:text-paper-50">
                    CGU
                  </Link>
                </li>
                <li>
                  <Link to="/mentions-legales?tab=rgpd" className="inline-flex min-h-11 items-center gap-1 text-paper-100/75 transition-colors hover:text-paper-50">
                    Confidentialité
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-6 text-xs text-paper-200/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Lègue Facile. Plateforme d’aide à la préparation.</p>
          <p className="font-medium tracking-wide text-paper-200/60">Les montants sont indicatifs et à vérifier avec un professionnel.</p>
        </div>
      </div>
    </footer>
  )
}
