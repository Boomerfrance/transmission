import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
  ArrowLeft,
  Calculator,
  Scale,
  Landmark,
  HelpCircle,
  Lightbulb,
  BookOpen,
  Clock,
} from 'lucide-react'
import { blog, type BlogArticleFull } from '../lib/api'

const categoryConfig: Record<string, { label: string; icon: typeof BookOpen; color: string }> = {
  fiscalite: { label: 'Fiscalité', icon: Calculator, color: 'bg-blue-50 text-blue-600 border-blue-100' },
  juridique: { label: 'Juridique', icon: Scale, color: 'bg-red-50 text-red-600 border-red-100' },
  patrimoine: { label: 'Patrimoine', icon: Landmark, color: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
  pratique: { label: 'Pratique', icon: Lightbulb, color: 'bg-amber-50 text-amber-600 border-amber-100' },
  faq: { label: 'FAQ', icon: HelpCircle, color: 'bg-purple-50 text-purple-600 border-purple-100' },
}

export default function BlogArticle() {
  const { slug } = useParams<{ slug: string }>()
  const [article, setArticle] = useState<BlogArticleFull | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return
    blog.get(slug)
      .then(setArticle)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [slug])

  const cfg = article ? (categoryConfig[article.category] || categoryConfig.pratique) : null
  const Icon = cfg?.icon || BookOpen

  // Estimate reading time (~200 words/min for French)
  const readingTime = article ? Math.max(1, Math.ceil(article.content.split(/\s+/).length / 200)) : 0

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
            <div className="flex items-center gap-3">
              <Link to="/connexion" className="inline-flex min-h-11 items-center text-sm font-medium text-navy-600 transition-colors hover:text-navy-800">Connexion</Link>
              <Link to="/inscription" className="inline-flex min-h-11 items-center rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-700">Commencer</Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link to="/blog" className="mb-8 inline-flex min-h-11 items-center gap-1.5 text-sm text-navy-500 transition-colors hover:text-navy-700">
          <ArrowLeft size={14} />
          Retour au blog
        </Link>

        {loading && (
          <div className="animate-pulse">
            <div className="h-8 w-32 bg-navy-100 rounded mb-6" />
            <div className="h-10 w-3/4 bg-navy-100 rounded mb-4" />
            <div className="h-5 w-1/2 bg-navy-50 rounded mb-8" />
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-4 bg-navy-50 rounded" style={{ width: `${90 - i * 5}%` }} />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="text-center py-16">
            <BookOpen size={48} className="mx-auto text-navy-500 mb-4" />
            <h3 className="text-lg font-medium text-navy-700 mb-2">Article introuvable</h3>
            <p className="text-navy-500 mb-6">Cet article n'existe pas ou a été retiré.</p>
            <Link to="/blog" className="inline-flex min-h-11 items-center text-sm font-medium text-navy-600 hover:text-navy-800">
              ← Retour au blog
            </Link>
          </div>
        )}

        {article && cfg && (
          <>
            {/* Category + meta */}
            <div className="flex items-center gap-3 mb-4">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${cfg.color}`}>
                <Icon size={12} />
                {cfg.label}
              </span>
              <span className="flex items-center gap-1 text-xs text-navy-500">
                <Clock size={12} />
                {readingTime} min de lecture
              </span>
            </div>

            {/* Title */}
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-navy-900 leading-tight mb-4">
              {article.title}
            </h1>

            {/* Summary */}
            <p className="text-lg text-navy-500 leading-relaxed mb-2">
              {article.summary}
            </p>

            {/* Author + date */}
            <div className="flex items-center gap-3 text-sm text-navy-500 mb-10 pb-8 border-b border-navy-100">
              <span>Par {article.authorName}</span>
              <span>·</span>
              <span>
                {new Date(article.createdAt).toLocaleDateString('fr-FR', {
                  day: 'numeric', month: 'long', year: 'numeric'
                })}
              </span>
            </div>

            {/* Content */}
            <article className="prose-transmission">
              <ReactMarkdown
                components={{
                  h1: ({ children }) => <h2 className="font-serif text-3xl font-bold text-navy-900 mt-10 mb-4">{children}</h2>,
                  h2: ({ children }) => <h2 className="font-serif text-2xl font-bold text-navy-800 mt-10 mb-4">{children}</h2>,
                  h3: ({ children }) => <h3 className="font-serif text-xl font-semibold text-navy-800 mt-8 mb-3">{children}</h3>,
                  p: ({ children }) => <p className="text-navy-600 leading-relaxed my-3">{children}</p>,
                  strong: ({ children }) => <strong className="font-semibold text-navy-800">{children}</strong>,
                  ul: ({ children }) => <ul className="list-disc space-y-1.5 my-4">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal space-y-1.5 my-4">{children}</ol>,
                  li: ({ children }) => <li className="ml-4 pl-2 text-navy-600 leading-relaxed">{children}</li>,
                  blockquote: ({ children }) => <blockquote className="border-l-4 border-navy-200 pl-4 py-2 my-4 text-navy-600 italic bg-navy-50/50 rounded-r-lg">{children}</blockquote>,
                  hr: () => <hr className="my-8 border-navy-100" />,
                  table: ({ children }) => <div className="my-4 overflow-x-auto"><table className="border-collapse">{children}</table></div>,
                  th: ({ children }) => <th className="px-4 py-2 border border-navy-100 text-sm text-left font-semibold">{children}</th>,
                  td: ({ children }) => <td className="px-4 py-2 border border-navy-100 text-sm">{children}</td>,
                  a: ({ children, href }) => <a href={href} className="text-navy-700 underline" rel="nofollow noreferrer">{children}</a>,
                }}
              >
                {article.content}
              </ReactMarkdown>
            </article>

            {/* CTA */}
            <div className="mt-12 p-8 rounded-2xl bg-navy-50/60 border border-navy-100 text-center">
              <h3 className="font-serif text-xl font-semibold text-navy-800 mb-2">
                Prêt à préparer votre transmission ?
              </h3>
              <p className="text-navy-500 text-sm mb-6">
                Utilisez notre simulateur gratuit pour estimer vos droits de succession.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/simulateur"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy-800 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-700"
                >
                  <Calculator size={16} />
                  Lancer le simulateur
                </Link>
                <Link
                  to="/inscription"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-navy-200 bg-white px-5 py-2.5 text-sm font-medium text-navy-700 transition-colors hover:border-navy-300"
                >
                  Créer mon espace famille
                </Link>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-navy-100 py-12 mt-12">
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
