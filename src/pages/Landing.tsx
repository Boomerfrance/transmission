import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Shield,
  Users,
  FileText,
  Calculator,
  ChevronRight,
  CheckCircle2,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../lib/AuthContext'

export default function Landing() {
  const { login } = useAuth()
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
              <span className="text-[16px] font-medium text-navy-800 tracking-[-0.01em]">Lègue Facile</span>
            </Link>
            <div className="hidden md:flex items-center gap-8">
              <a href="#fonctionnalites" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Fonctionnalités</a>
              <a href="#comment-ca-marche" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Comment ça marche</a>
              <Link to="/simulateur" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Simulateur</Link>
              <Link to="/blog" className="inline-flex min-h-11 items-center text-sm text-navy-600 transition-colors hover:text-navy-800">Blog & FAQ</Link>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => void login()}
                className="min-h-11 rounded-lg px-3 text-sm font-medium text-navy-600 transition-colors hover:bg-navy-50 hover:text-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
              >
                Connexion
              </button>
              <Link
                to="/simulateur"
                aria-label="Essayer le simulateur sans compte"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700"
              >
                <span className="sm:hidden">Essayer</span>
                <span className="hidden sm:inline">Essayer sans compte</span>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[#fbfaf7]">
        <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[48%] bg-[#f2efe7] lg:block" />
        <div className="pointer-events-none absolute -left-28 top-16 -z-10 h-72 w-72 rounded-full border border-gold-300/40" aria-hidden="true" />

        <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:px-8 lg:py-24">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 border-b border-gold-400/70 pb-2 text-xs font-semibold uppercase tracking-[0.16em] text-gold-800">
              <Sparkles size={14} aria-hidden="true" />
              Une préparation claire, à votre rythme
            </div>
            <h1 className="max-w-2xl font-serif text-[2.7rem] font-semibold leading-[1.04] tracking-[-0.025em] text-navy-950 sm:text-6xl lg:text-[4.2rem]">
              Les bonnes questions, avant le rendez-vous.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-navy-600 sm:text-lg sm:leading-8">
              Rassemblez les informations de votre famille, repérez ce qui reste à clarifier et préparez un dossier à relire avec votre notaire.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/simulateur" className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-navy-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900">
                <Calculator size={17} aria-hidden="true" /> Commencer par une estimation
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link to="/inscription" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-navy-300 bg-transparent px-5 py-3 text-sm font-semibold text-navy-800 transition-colors hover:border-navy-500 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900">
                Préparer en famille <ChevronRight size={17} aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-navy-500 sm:text-sm">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-700" aria-hidden="true" /> Sans compte pour commencer</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-700" aria-hidden="true" /> Montants indicatifs à vérifier</span>
            </div>
            <Link
              to="/mentions-legales?tab=rgpd"
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-md text-xs font-medium text-navy-600 underline decoration-navy-300 underline-offset-2 transition-colors hover:text-navy-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 sm:text-sm"
            >
              <Shield size={14} aria-hidden="true" /> Comprendre le partage et la confidentialité des données
            </Link>
          </div>

          <div className="relative mx-auto w-full max-w-lg lg:ml-auto">
            <div className="absolute -right-3 -top-3 h-full w-full border border-gold-400/60 sm:-right-5 sm:-top-5" aria-hidden="true" />
            <div className="relative border border-navy-200 bg-white p-5 shadow-[0_24px_70px_-38px_rgba(24,27,37,0.35)] sm:p-7">
              <div className="flex items-start justify-between gap-5 border-b border-navy-100 pb-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-700">Votre espace de préparation</p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-navy-900 sm:text-3xl">Avancer, étape par étape</h2>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold-300 text-gold-700" aria-hidden="true"><FileText size={18} /></div>
              </div>
              <ol className="mt-2 divide-y divide-navy-100">
                {[
                  { number: '01', title: 'Structure familiale', detail: 'Qui est concerné ?' },
                  { number: '02', title: 'Biens et documents', detail: 'Quelles informations réunir ?' },
                  { number: '03', title: 'Questions à discuter', detail: 'Qu’est-ce qui reste à clarifier ?' },
                  { number: '04', title: 'Dossier de préparation', detail: 'Que revoir avec le notaire ?' },
                ].map((step) => (
                  <li key={step.number} className="flex items-center gap-4 py-4">
                    <span className="font-serif text-lg text-gold-700">{step.number}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-navy-800">{step.title}</p>
                      <p className="mt-0.5 text-xs text-navy-500">{step.detail}</p>
                    </div>
                    <ArrowRight size={15} className="shrink-0 text-navy-500" aria-hidden="true" />
                  </li>
                ))}
              </ol>
              <div className="mt-3 border-l-2 border-gold-500 bg-[#fbfaf7] px-4 py-3">
                <p className="text-xs leading-relaxed text-navy-600">Le simulateur donne un repère indicatif. Il ne remplace ni l’analyse de votre situation ni les conseils d’un notaire.</p>
              </div>
            </div>
            <p className="mt-4 text-right text-[10px] font-medium uppercase tracking-[0.15em] text-navy-500">Lègue Facile · préparer avant de décider</p>
          </div>
        </div>
      </section>

      {/* What families can do */}
      <section className="bg-navy-800 py-12" aria-labelledby="benefits-heading">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 id="benefits-heading" className="sr-only">Pourquoi préparer avec Lègue Facile</h2>
          <div className="grid grid-cols-1 gap-8 text-center md:grid-cols-3">
            <div className="mx-auto max-w-sm">
              <h3 className="font-serif text-xl font-bold text-white mb-2">Commencer sans compte</h3>
              <div className="text-navy-200 text-sm leading-relaxed">Obtenez un premier repère avec le simulateur, puis explorez les limites du calcul.</div>
            </div>
            <div className="mx-auto max-w-sm">
              <h3 className="font-serif text-xl font-bold text-white mb-2">Préparer à plusieurs</h3>
              <div className="text-navy-200 text-sm leading-relaxed">Rassemblez les informations et les points à discuter dans un espace familial partagé.</div>
            </div>
            <div className="mx-auto max-w-sm">
              <h3 className="font-serif text-xl font-bold text-white mb-2">Arriver avec un dossier</h3>
              <div className="text-navy-200 text-sm leading-relaxed">Organisez les éléments utiles à votre rendez-vous et faites valider les questions par un notaire.</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="fonctionnalites" className="py-20 lg:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-navy-900 mb-4">
              Les outils pour préparer votre rendez-vous
            </h2>
            <p className="text-navy-500 text-lg max-w-2xl mx-auto">
              Des outils pour rassembler les informations familiales, faire ressortir les points à discuter et préparer votre rendez-vous chez le notaire.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Calculator,
                title: 'Simulateur fiscal',
                desc: 'Estimez vos droits de succession et explorez les scénarios de donation en quelques clics.',
                color: 'bg-blue-50 text-blue-600',
              },
              {
                icon: Users,
                title: 'Questions familiales',
                desc: 'Chaque membre de l’espace peut noter son point de vue séparément et repérer les sujets à discuter avec ses proches.',
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                icon: FileText,
                title: 'Dossier Notaire',
                desc: 'Préparez un dossier de synthèse pour organiser votre rendez-vous chez le notaire.',
                color: 'bg-amber-50 text-amber-600',
              },
              {
                icon: Shield,
                title: 'Confidentialité',
                desc: 'Les accès sont réservés aux membres autorisés de votre espace familial. Consultez les données traitées et les limites de confidentialité.',
                color: 'bg-purple-50 text-purple-600',
              },
            ].map(({ icon: Icon, title, desc, color }) => (
              <div
                key={title}
                className="group p-6 rounded-2xl border border-navy-100/60 hover:border-navy-200 hover:shadow-lg hover:shadow-navy-100/30 transition-all bg-white"
              >
                <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center mb-4`}>
                  <Icon size={20} />
                </div>
                <h3 className="font-semibold text-navy-800 mb-2">{title}</h3>
                <p className="text-navy-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="comment-ca-marche" className="py-20 lg:py-28 bg-navy-50/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-navy-900 mb-4">
              Comment ça marche
            </h2>
            <p className="text-navy-500 text-lg max-w-2xl mx-auto">
              Un parcours de préparation en quatre étapes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                step: '01',
                title: 'Structurez',
                desc: 'Rassemblez les personnes concernées dans l’arbre familial et vérifiez les liens déclarés.',
              },
              {
                step: '02',
                title: 'Inventoriez',
                desc: 'Ajoutez les biens et dettes utiles à votre préparation.',
              },
              {
                step: '03',
                title: 'Mettez en commun',
                desc: 'Répondez aux questions de préparation et notez les points à discuter en famille.',
              },
              {
                step: '04',
                title: 'Préparez le rendez-vous',
                desc: 'Rassemblez les documents, explorez une estimation indicative et relisez le dossier.',
              },
            ].map(({ step, title, desc }) => (
              <div key={step} className="relative">
                <div className="text-5xl font-serif text-navy-200/60 mb-3">{step}</div>
                <h3 className="font-semibold text-navy-800 text-lg mb-2">{title}</h3>
                <p className="text-navy-500 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-3xl bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 px-8 py-16 sm:px-16 text-center overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gold-400/10 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-navy-400/10 rounded-full blur-3xl" />

            <div className="relative">
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white mb-4">
                Commencez dès aujourd'hui
              </h2>
              <p className="text-navy-200 text-lg max-w-xl mx-auto mb-8">
                Commencez par une estimation indicative, puis préparez les informations à revoir avec un notaire.
                Le simulateur est accessible sans compte.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/simulateur"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-medium text-navy-800 shadow-lg transition-colors hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <Calculator size={18} aria-hidden="true" />
                  Lancer le simulateur gratuit
                </Link>
                <Link
                  to="/inscription"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-navy-500/60 bg-navy-700/60 px-6 py-3.5 font-medium text-white transition-colors hover:bg-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  Créer mon espace
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-navy-100 py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-navy-900 flex items-center justify-center">
                <span className="text-white text-[10px] font-semibold tracking-tight">LF</span>
              </div>
              <span className="text-[14px] font-medium text-navy-700">Lègue Facile</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/mentions-legales?tab=mentions" className="inline-flex min-h-11 items-center text-sm text-navy-500 transition-colors hover:text-navy-600">Mentions légales</Link>
              <Link to="/mentions-legales?tab=cgu" className="inline-flex min-h-11 items-center text-sm text-navy-500 transition-colors hover:text-navy-600">CGU</Link>
              <Link to="/mentions-legales?tab=rgpd" className="inline-flex min-h-11 items-center text-sm text-navy-500 transition-colors hover:text-navy-600">RGPD</Link>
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
