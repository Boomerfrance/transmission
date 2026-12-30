import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Scale,
  Landmark,
  HelpCircle,
  Lightbulb,
  BookOpen,
  Clock,
} from 'lucide-react'
import { blog, type BlogArticleFull } from '../lib/api'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'

const categoryConfig: Record<string, { label: string; icon: typeof BookOpen; badge: string }> = {
  fiscalite: { label: 'Fiscalité', icon: Calculator, badge: 'border-gold-300/70 bg-gold-50 text-gold-800' },
  juridique: { label: 'Juridique', icon: Scale, badge: 'border-seal-200 bg-seal-50 text-seal-700' },
  patrimoine: { label: 'Patrimoine', icon: Landmark, badge: 'border-navy-200 bg-navy-50 text-navy-700' },
  pratique: { label: 'Pratique', icon: Lightbulb, badge: 'border-gold-200 bg-gold-50 text-gold-800' },
  faq: { label: 'FAQ', icon: HelpCircle, badge: 'border-navy-200 bg-paper-100 text-navy-600' },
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

  const readingTime = article ? Math.max(1, Math.ceil(article.content.split(/\s+/).length / 200)) : 0

  return (
    <div className="min-h-screen bg-paper-100">
      <PublicHeader tone="dark" />

      <main id="contenu">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <Link
            to="/blog"
            className="mb-8 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-navy-600 transition-colors hover:text-navy-950"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Retour au blog
          </Link>

          {loading && (
            <div className="animate-pulse rounded-xl border border-navy-900/10 bg-paper-50 p-7 sm:p-10">
              <div className="mb-6 h-5 w-28 rounded bg-navy-100" />
              <div className="mb-4 h-10 w-3/4 rounded bg-navy-100" />
              <div className="mb-8 h-5 w-1/2 rounded bg-navy-50" />
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className="h-4 rounded bg-navy-50" style={{ width: `${90 - i * 5}%` }} />
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-navy-900/10 bg-paper-50 px-6 py-16 text-center">
              <BookOpen size={44} className="mx-auto mb-4 text-navy-400" aria-hidden="true" />
              <h1 className="mb-2 font-serif text-2xl font-semibold text-navy-900">Article introuvable</h1>
              <p className="mb-6 text-sm text-navy-600">Cet article n’existe pas ou a été retiré.</p>
              <Link to="/blog" className="lf-btn lf-btn-outline-ink">
                Retour au blog
              </Link>
            </div>
          )}

          {article && cfg && (
            <article className="overflow-hidden rounded-xl border border-navy-900/10 bg-paper-50 shadow-sm">
              <header className="border-b border-navy-900/10 px-6 py-8 sm:px-10 sm:py-10">
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cfg.badge}`}>
                    <Icon size={12} aria-hidden="true" />
                    {cfg.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-navy-500">
                    <Clock size={12} aria-hidden="true" />
                    {readingTime} min de lecture
                  </span>
                </div>

                <h1 className="font-serif text-[2rem] font-medium leading-[1.08] tracking-[-0.032em] text-navy-950 sm:text-[2.75rem]">
                  {article.title}
                </h1>

                <p className="mt-4 text-base leading-7 text-navy-600 sm:text-[17px]">
                  {article.summary}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-navy-500">
                  <span>Par {article.authorName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(article.createdAt).toLocaleDateString('fr-FR', {
                      day: 'numeric', month: 'long', year: 'numeric'
                    })}
                  </span>
                </div>
              </header>

              <div className="px-6 py-8 sm:px-10 sm:py-10">
                <div className="prose-transmission">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => <h2 className="mt-9 mb-4 font-serif text-[1.85rem] font-semibold leading-tight text-navy-950 first:mt-0">{children}</h2>,
                      h2: ({ children }) => <h2 className="mt-9 mb-4 font-serif text-[1.6rem] font-semibold leading-tight text-navy-900">{children}</h2>,
                      h3: ({ children }) => <h3 className="mt-7 mb-3 font-serif text-[1.3rem] font-semibold text-navy-900">{children}</h3>,
                      p: ({ children }) => <p className="my-3.5 text-[15px] leading-7 text-navy-700">{children}</p>,
                      strong: ({ children }) => <strong className="font-semibold text-navy-950">{children}</strong>,
                      ul: ({ children }) => <ul className="my-4 list-disc space-y-2 pl-5 marker:text-gold-600">{children}</ul>,
                      ol: ({ children }) => <ol className="my-4 list-decimal space-y-2 pl-5 marker:font-semibold marker:text-gold-700">{children}</ol>,
                      li: ({ children }) => <li className="pl-1 text-[15px] leading-7 text-navy-700">{children}</li>,
                      blockquote: ({ children }) => <blockquote className="my-5 rounded-r-lg border-l-2 border-gold-500 bg-paper-100 px-5 py-3 text-[15px] italic leading-7 text-navy-700">{children}</blockquote>,
                      hr: () => <hr className="my-8 border-navy-900/10" />,
                      table: ({ children }) => <div className="my-5 overflow-x-auto rounded-lg border border-navy-900/10"><table className="w-full border-collapse">{children}</table></div>,
                      th: ({ children }) => <th className="border-b border-navy-900/10 bg-paper-100 px-4 py-2.5 text-left text-sm font-semibold text-navy-900">{children}</th>,
                      td: ({ children }) => <td className="border-b border-navy-900/8 px-4 py-2.5 text-sm text-navy-700">{children}</td>,
                      a: ({ children, href }) => <a href={href} className="font-medium text-navy-800 underline decoration-gold-500/60 underline-offset-4 hover:text-navy-950" rel="nofollow noreferrer">{children}</a>,
                    }}
                  >
                    {article.content}
                  </ReactMarkdown>
                </div>
              </div>

              <footer className="lf-ink relative overflow-hidden px-6 py-8 text-paper-50 sm:px-10 sm:py-10">
                <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-40" aria-hidden="true" />
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-serif text-[1.5rem] font-medium leading-tight text-paper-50">
                      Prêt à préparer votre transmission ?
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-paper-100/65">
                      Première estimation indicative, sans compte — puis un dossier à relire avec votre notaire.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
                    <Link to="/simulateur" className="lf-btn lf-btn-primary">
                      <Calculator size={16} aria-hidden="true" />
                      Simulateur
                    </Link>
                    <Link to="/inscription" className="lf-btn lf-btn-outline-light">
                      Mon espace
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </footer>
            </article>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  )
}
