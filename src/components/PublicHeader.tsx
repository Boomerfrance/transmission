import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { BrandLockup } from './BrandMark'

type PublicHeaderProps = {
  tone?: 'dark' | 'light'
  landingAnchors?: boolean
  primaryAction?: {
    to: string
    label: string
    mobileLabel?: string
  }
}

export default function PublicHeader({
  tone = 'light',
  landingAnchors = false,
  primaryAction = { to: '/inscription', label: 'Créer mon espace', mobileLabel: 'Commencer' },
}: PublicHeaderProps) {
  const [open, setOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const dark = tone === 'dark'

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const links = landingAnchors
    ? [
        { href: '#outils', label: 'Fonctionnalités' },
        { href: '#parcours', label: 'Le parcours' },
        { to: '/simulateur', label: 'Simulateur' },
        { to: '/blog', label: 'Blog & FAQ' },
      ]
    : [
        { to: '/', label: 'Accueil' },
        { to: '/simulateur', label: 'Simulateur' },
        { to: '/comparateur', label: 'Comparateur' },
        { to: '/blog', label: 'Blog & FAQ' },
      ]

  const linkClass = dark
    ? 'inline-flex min-h-11 items-center text-sm font-medium text-paper-100/75 transition-colors hover:text-paper-50'
    : 'inline-flex min-h-11 items-center text-sm font-medium text-navy-600 transition-colors hover:text-navy-950'
  const activeClass = dark ? 'text-paper-50' : 'text-navy-950'

  return (
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-xl ${
        dark
          ? 'lf-focus-light border-paper-50/10 bg-navy-950/92 text-paper-50'
          : 'border-navy-900/10 bg-paper-50/90 text-navy-900'
      }`}
    >
      <a
        href="#contenu"
        className={`sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[60] focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-semibold ${
          dark ? 'focus:bg-paper-50 focus:text-navy-950' : 'focus:bg-navy-900 focus:text-paper-50'
        }`}
      >
        Aller au contenu
      </a>
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLockup tone={dark ? 'cream' : 'ink'} size="md" className="shrink-0" />

        <nav className="hidden items-center gap-7 md:flex" aria-label="Navigation publique">
          {links.map((link) =>
            'href' in link ? (
              <a key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </a>
            ) : (
              <Link
                key={link.to}
                to={link.to}
                aria-current={pathname === link.to ? 'page' : undefined}
                className={`${linkClass} ${pathname === link.to ? activeClass : ''}`}
              >
                {link.label}
              </Link>
            ),
          )}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <Link
            to="/connexion"
            className={`hidden min-h-11 items-center px-2 text-sm font-medium transition-colors sm:inline-flex ${
              dark ? 'text-paper-100/80 hover:text-paper-50' : 'text-navy-600 hover:text-navy-950'
            }`}
          >
            Connexion
          </Link>
          <Link
            to={primaryAction.to}
            className={`lf-btn hidden sm:inline-flex ${dark ? 'lf-btn-primary' : 'lf-btn-ink'} px-4 text-[13px]`}
          >
            {primaryAction.label}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link
            to={primaryAction.to}
            className={`lf-btn inline-flex sm:hidden ${dark ? 'lf-btn-primary' : 'lf-btn-ink'} px-3 text-xs`}
          >
            {primaryAction.mobileLabel ?? primaryAction.label}
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg md:hidden ${
              dark ? 'text-paper-50 hover:bg-paper-50/10' : 'text-navy-800 hover:bg-navy-900/5'
            }`}
          >
            {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="public-mobile-menu"
          className={`border-t px-4 pb-5 pt-3 md:hidden ${
            dark ? 'border-paper-50/10 bg-navy-950 text-paper-50' : 'border-navy-900/10 bg-paper-50 text-navy-900'
          }`}
        >
          <nav className="flex flex-col" aria-label="Navigation publique mobile">
            {links.map((link) =>
              'href' in link ? (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={`inline-flex min-h-12 items-center border-b text-base font-medium ${
                    dark ? 'border-paper-50/10 text-paper-100' : 'border-navy-900/10 text-navy-800'
                  }`}
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className={`inline-flex min-h-12 items-center border-b text-base font-medium ${
                    dark ? 'border-paper-50/10 text-paper-100' : 'border-navy-900/10 text-navy-800'
                  }`}
                >
                  {link.label}
                </Link>
              ),
            )}
            <Link
              to="/connexion"
              onClick={() => setOpen(false)}
              className={`mt-4 inline-flex min-h-11 items-center text-sm font-semibold ${
                dark ? 'text-gold-300' : 'text-navy-700'
              }`}
            >
              Connexion à mon espace
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}
