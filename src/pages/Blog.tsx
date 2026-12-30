import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  ArrowRight,
  Calculator,
  Scale,
  Landmark,
  HelpCircle,
  Lightbulb,
  ArrowLeft,
} from 'lucide-react'
import { blog, type BlogArticle } from '../lib/api'

const categoryConfig: Record<string, { label: string; icon: typeof BookOpen; color: string }> = {
  fiscalite: { label: 'Fiscalité', icon: Calculator, color: 'bg-blue-50 text-blue-600 border-blue-100' },
  juridique: { label: 'Juridique', icon: Scale, color: 'bg-red-50 text-red-600 border-red-100' },
  patrimoine: { label: 'Patrimoine', icon: Landmark, color: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
  pratique: { label: 'Pratique', icon: Lightbulb, color: 'bg-amber-50 text-amber-600 border-amber-100' },
  faq: { label: 'FAQ', icon: HelpCircle, color: 'bg-purple-50 text-purple-600 border-purple-100' },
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
    <div className="min-h-screen bg-white">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-navy-100/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex min-h-11 items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-navy-900 flex items-center justify-center">
                <span className="text-white text-[11px] font-semibold tracking-tight">LF</span>
              </div>
              <span className="font-serif text-navy-800 text-lg">Lègue Facile</span>
            </Link>
            <div className="hidden md:flex items-center gap-8">
              <Link to="/" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Accueil</Link>
              <Link to="/simulateur" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Simulateur</Link>
              <span className="inline-flex min-h-11 items-center text-sm font-medium text-navy-800">Blog & FAQ</span>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/connexion" className="inline-flex min-h-11 items-center text-sm font-medium text-navy-600 transition-colors hover:text-navy-800">Connexion</Link>
              <Link to="/inscription" className="inline-flex min-h-11 items-center rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-700">Commencer</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Header */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-navy-50/50 via-transparent to-transparent" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12">
          <Link to="/" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-navy-500 transition-colors hover:text-navy-700">
            <ArrowLeft size={14} />
            Retour à l'accueil
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-navy-900 mb-4">
            Blog & FAQ
          </h1>
          <p className="text-lg text-navy-500 max-w-2xl">
            Guides pratiques, analyses fiscales et réponses à vos questions sur la transmission patrimoniale en France.
          </p>
        </div>
      </section>

      {/* Category filters */}
      {categories.length > 1 && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveCategory(null)}
              className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                !activeCategory
                  ? 'bg-navy-800 text-white border-navy-800'
                  : 'bg-white text-navy-600 border-navy-200 hover:border-navy-300'
              }`}
            >
              Tous
            </button>
            {categories.map(cat => {
              const cfg = categoryConfig[cat] || categoryConfig.pratique
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                  className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    activeCategory === cat
                      ? 'bg-navy-800 text-white border-navy-800'
                      : `bg-white text-navy-600 border-navy-200 hover:border-navy-300`
                  }`}
                >
                  {cfg.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Articles grid */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        {loading && !loadError ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl border border-navy-100 p-6 animate-pulse">
                <div className="h-6 w-20 bg-navy-100 rounded mb-4" />
                <div className="h-6 w-3/4 bg-navy-100 rounded mb-3" />
                <div className="h-4 w-full bg-navy-50 rounded mb-2" />
                <div className="h-4 w-2/3 bg-navy-50 rounded" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <section className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center" role="alert" aria-busy={loading}>
            <BookOpen size={36} className="mx-auto text-amber-700 mb-3" aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-navy-900">Les guides ne sont pas disponibles</h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-600">Le contenu n’a pas pu être chargé. Réessayez dans un instant.</p>
            {loading && <p className="mt-2 text-sm text-navy-600" role="status">Nouvelle tentative en cours…</p>}
            <button
              type="button"
              onClick={() => { if (!loading) void loadArticles() }}
              aria-disabled={loading}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-700 aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              {loading ? 'Nouvelle tentative…' : 'Réessayer'} <ArrowRight size={15} aria-hidden="true" />
            </button>
          </section>
        ) : filtered.length === 0 && articles.length > 0 ? (
          <section className="mx-auto max-w-xl py-12 text-center" role="status">
            <BookOpen size={40} className="mx-auto text-navy-500 mb-3" aria-hidden="true" />
            <h2 className="text-lg font-medium text-navy-700">Aucun guide dans cette catégorie</h2>
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-navy-200 px-4 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-50"
            >
              Afficher tous les guides
            </button>
          </section>
        ) : filtered.length === 0 ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-navy-100 bg-navy-50/40 px-6 py-10 text-center" role="status">
            <BookOpen size={40} className="mx-auto text-navy-500 mb-3" aria-hidden="true" />
            <h2 className="font-serif text-xl font-semibold text-navy-900">Aucun guide publié pour le moment</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-navy-600">Vous pouvez déjà préparer une première estimation indicative ou créer un espace pour rassembler les informations de votre famille.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link to="/simulateur" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700">
                Ouvrir le simulateur <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link to="/inscription" className="inline-flex min-h-11 items-center rounded-lg border border-navy-200 bg-white px-4 py-2 text-sm font-medium text-navy-700 transition-colors hover:bg-navy-50">
                Créer mon espace
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(article => {
              const cfg = categoryConfig[article.category] || categoryConfig.pratique
              const Icon = cfg.icon
              return (
                <Link
                  key={article.id}
                  to={`/blog/${article.slug}`}
                  className="group rounded-2xl border border-navy-100/60 hover:border-navy-200 hover:shadow-lg hover:shadow-navy-100/30 transition-all bg-white overflow-hidden"
                >
                  <div className="p-6">
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${cfg.color} mb-4`}>
                      <Icon size={12} />
                      {cfg.label}
                    </div>
                    <h2 className="font-serif text-xl font-semibold text-navy-800 mb-3 group-hover:text-navy-600 transition-colors leading-tight">
                      {article.title}
                    </h2>
                    <p className="text-navy-500 text-sm leading-relaxed mb-4 line-clamp-3">
                      {article.summary}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-navy-500">
                        {new Date(article.createdAt).toLocaleDateString('fr-FR', {
                          day: 'numeric', month: 'long', year: 'numeric'
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-navy-600 group-hover:text-navy-800 transition-colors">
                        Lire
                        <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-navy-100 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-navy-900 flex items-center justify-center">
                <span className="text-white text-[10px] font-semibold tracking-tight">LF</span>
              </div>
              <span className="font-serif font-medium text-navy-700">Lègue Facile</span>
            </div>
            <p className="text-sm text-navy-500">
              © 2026 Lègue Facile. Plateforme d'aide à la préparation — ne constitue pas un conseil juridique ou fiscal.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
