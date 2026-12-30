import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Scale,
  Landmark,
  HelpCircle,
  Lightbulb,
} from 'lucide-react'
import { blog, type BlogArticle } from '../lib/api'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'

const categoryConfig: Record<string, { label: string; icon: typeof BookOpen; badge: string }> = {
  fiscalite: { label: 'Fiscalité', icon: Calculator, badge: 'border-gold-300/70 bg-gold-50 text-gold-800' },
  juridique: { label: 'Juridique', icon: Scale, badge: 'border-seal-200 bg-seal-50 text-seal-700' },
  patrimoine: { label: 'Patrimoine', icon: Landmark, badge: 'border-navy-200 bg-navy-50 text-navy-700' },
  pratique: { label: 'Pratique', icon: Lightbulb, badge: 'border-gold-200 bg-paper-100 text-gold-800' },
  faq: { label: 'FAQ', icon: HelpCircle, badge: 'border-navy-200 bg-paper-50 text-navy-600' },
}

export default function Blog() {
  const [articles, setArticles] = useState<BlogArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const loadArticles = useCallback(async () => {
    setLoading(true)
    try {
      setArticles(await blog.list())
      setLoadError(false)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadArticles()
  }, [loadArticles])

  const categories = [...new Set(articles.map(a => a.category))]
  const filtered = activeCategory
    ? articles.filter(a => a.category === activeCategory)
    : articles

  return (
    <div className="min-h-screen bg-paper-100">
      <PublicHeader tone="dark" />

      <main id="contenu">
        {/* Editorial header */}
        <section className="lf-ink relative isolate overflow-hidden text-paper-50">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-50" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -right-28 top-6 h-[24rem] w-[24rem] rounded-full border border-gold-300/15"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300/85">Guides & réponses</p>
            <h1 className="mt-4 max-w-2xl font-serif text-[2.75rem] font-medium leading-[1.02] tracking-[-0.038em] text-paper-50 sm:text-[4rem]">
              Blog <span className="italic text-gold-200">&amp; FAQ</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-paper-100/70 sm:text-base">
              Guides pratiques, analyses fiscales et réponses à vos questions sur la transmission patrimoniale en France.
            </p>
          </div>
        </section>

        {/* Category filters */}
        {categories.length > 1 && (
          <div className="border-b border-navy-900/10 bg-paper-50">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-5 sm:px-6 lg:px-8">
              <span className="mr-2 text-[10px] font-bold uppercase tracking-[0.16em] text-navy-500">Thèmes</span>
              <button
                type="button"
                aria-pressed={!activeCategory}
                onClick={() => setActiveCategory(null)}
                className={`min-h-11 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
                  !activeCategory
                    ? 'border-navy-900 bg-navy-900 text-paper-50'
                    : 'border-navy-900/15 bg-transparent text-navy-600 hover:border-navy-900/35 hover:text-navy-950'
                }`}
              >
                Tous
              </button>
              {categories.map(cat => {
                const cfg = categoryConfig[cat] || categoryConfig.pratique
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={activeCategory === cat}
                    onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                    className={`min-h-11 rounded-full border px-4 text-[13px] font-semibold transition-colors ${
                      activeCategory === cat
                        ? 'border-navy-900 bg-navy-900 text-paper-50'
                        : 'border-navy-900/15 bg-transparent text-navy-600 hover:border-navy-900/35 hover:text-navy-950'
                    }`}
                  >
                    {cfg.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Articles */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          {loading && !loadError ? (
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-navy-900/10 bg-navy-900/10 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse bg-paper-50 p-7">
                  <div className="mb-5 h-5 w-24 rounded bg-navy-100" />
                  <div className="mb-3 h-6 w-3/4 rounded bg-navy-100" />
                  <div className="mb-2 h-4 w-full rounded bg-navy-50" />
                  <div className="h-4 w-2/3 rounded bg-navy-50" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <section className="mx-auto max-w-xl rounded-xl border border-amber-200 bg-amber-50/70 p-7 text-center" role="alert" aria-busy={loading}>
              <BookOpen size={34} className="mx-auto mb-3 text-amber-700" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-navy-900">Les guides ne sont pas disponibles</h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-600">Le contenu n’a pas pu être chargé. Réessayez dans un instant.</p>
              {loading && <p className="mt-2 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
              <button
                type="button"
                onClick={() => { if (!loading) void loadArticles() }}
                aria-disabled={loading}
                className="lf-btn lf-btn-ink mt-5 aria-disabled:cursor-wait aria-disabled:opacity-60"
              >
                {loading ? 'Nouvelle tentative…' : 'Réessayer'} <ArrowRight size={15} aria-hidden="true" />
              </button>
            </section>
          ) : filtered.length === 0 && articles.length > 0 ? (
            <section className="mx-auto max-w-xl py-12 text-center" role="status">
              <BookOpen size={40} className="mx-auto mb-3 text-navy-400" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-navy-900">Aucun guide dans cette catégorie</h2>
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className="lf-btn lf-btn-outline-ink mt-5"
              >
                Afficher tous les guides
              </button>
            </section>
          ) : filtered.length === 0 ? (
            <section className="mx-auto max-w-2xl rounded-xl border border-navy-900/10 bg-paper-50 px-6 py-12 text-center" role="status">
              <BookOpen size={40} className="mx-auto mb-3 text-navy-400" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-navy-900">Aucun guide publié pour le moment</h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-navy-600">
                Vous pouvez déjà préparer une première estimation indicative ou créer un espace pour rassembler les informations de votre famille.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/simulateur" className="lf-btn lf-btn-ink">
                  Ouvrir le simulateur <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link to="/inscription" className="lf-btn lf-btn-outline-ink">
                  Créer mon espace
                </Link>
              </div>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-navy-900/10 bg-navy-900/10 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map(article => {
                const cfg = categoryConfig[article.category] || categoryConfig.pratique
                const Icon = cfg.icon
                return (
                  <Link
                    key={article.id}
                    to={`/blog/${article.slug}`}
                    className="group flex flex-col bg-paper-50 p-7 transition-colors hover:bg-white"
                  >
                    <div className="mb-5 flex items-center justify-between gap-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cfg.badge}`}>
                        <Icon size={12} aria-hidden="true" />
                        {cfg.label}
                      </span>
                      <ArrowUpRight
                        size={17}
                        className="text-navy-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-navy-800"
                        aria-hidden="true"
                      />
                    </div>
                    <h2 className="mb-3 font-serif text-[1.55rem] font-semibold leading-[1.15] tracking-[-0.025em] text-navy-950 transition-colors group-hover:text-navy-700">
                      {article.title}
                    </h2>
                    <p className="mb-6 line-clamp-3 flex-1 text-sm leading-6 text-navy-600">
                      {article.summary}
                    </p>
                    <div className="flex items-center justify-between border-t border-navy-900/10 pt-4">
                      <span className="text-xs text-navy-500">
                        {new Date(article.createdAt).toLocaleDateString('fr-FR', {
                          day: 'numeric', month: 'long', year: 'numeric'
                        })}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy-700">
                        Lire
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
