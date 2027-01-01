import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Check,
  FileDown,
  FileText,
  GitCompareArrows,
  Landmark,
  ShieldCheck,
  Users,
} from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'

const preparationSteps = [
  {
    number: '01',
    title: 'Structure familiale',
    question: 'Qui est concerné ?',
    detail: 'Déclarez les personnes, les liens et la personne de référence pour éviter les suppositions.',
  },
  {
    number: '02',
    title: 'Biens et documents',
    question: 'Quelles informations réunir ?',
    detail: 'Rassemblez les actifs, les dettes et les pièces utiles. Les éléments manquants restent visibles.',
  },
  {
    number: '03',
    title: 'Questions à discuter',
    question: 'Qu’est-ce qui reste à clarifier ?',
    detail: 'Chaque proche peut noter son point de vue personnel, distinct de la réponse commune du Canvas.',
  },
  {
    number: '04',
    title: 'Dossier de préparation',
    question: 'Que revoir avec le notaire ?',
    detail: 'Relisez la synthèse, les hypothèses et les questions ouvertes avant votre rendez-vous.',
  },
]

const tools = [
  {
    icon: Calculator,
    title: 'Simulateur fiscal',
    description: 'Une première estimation indicative pour la succession ou la donation, avec les barèmes et les limites affichés.',
    meta: 'Sans compte',
    to: '/simulateur',
  },
  {
    icon: GitCompareArrows,
    title: 'Comparateur « Et si… ? »',
    description: 'Mettez deux options côte à côte — donation ou succession, pleine propriété ou démembrement, assurance-vie avant ou après 70 ans — pour voir les conséquences, pas optimiser.',
    meta: 'Sans compte',
    to: '/comparateur',
  },
  {
    icon: Landmark,
    title: 'Arbre & patrimoine',
    description: 'Déclarez les liens familiaux, les biens et les dettes dans un espace partagé, lisible par ceux qui y ont accès.',
    meta: 'Espace famille',
    to: '/inscription',
  },
  {
    icon: Users,
    title: 'Canvas familial',
    description: 'Chaque membre peut ajouter son point de vue personnel sans modifier la réponse commune, pour faire apparaître les sujets à discuter.',
    meta: 'Espace famille',
    to: '/inscription',
  },
  {
    icon: FileDown,
    title: 'Dossier notaire',
    description: 'Une synthèse à relire avec votre notaire : situation déclarée, scénarios enregistrés et questions à vérifier.',
    meta: 'Espace famille',
    to: '/inscription',
  },
]

const journeySteps = [
  {
    number: '01',
    title: 'Structurez',
    description: 'Rassemblez les personnes concernées dans l’arbre familial et vérifiez les liens déclarés.',
  },
  {
    number: '02',
    title: 'Inventoriez',
    description: 'Ajoutez les biens et dettes utiles à votre préparation.',
  },
  {
    number: '03',
    title: 'Mettez en commun',
    description: 'Répondez aux questions de préparation et notez les points à discuter en famille.',
  },
  {
    number: '04',
    title: 'Préparez le rendez-vous',
    description: 'Rassemblez les documents, explorez une estimation indicative et relisez le dossier.',
  },
]

const dossierSections = [
  'Résumé du dossier',
  'Inventaire du patrimoine',
  'Situation familiale déclarée',
  'Simulation fiscale indicative',
  'Scénarios enregistrés',
  'Canvas familial',
  'Checklist de préparation',
  'État des documents',
]

export default function Landing() {
  const [activeStep, setActiveStep] = useState(0)
  const currentStep = preparationSteps[activeStep]

  return (
    <div className="min-h-screen bg-paper-100">
      <PublicHeader
        tone="dark"
        landingAnchors
        primaryAction={{ to: '/simulateur', label: 'Essayer sans compte', mobileLabel: 'Essayer' }}
      />

      <main id="contenu">
        {/* Hero — the preparation dossier as the first viewport */}
        <section className="lf-ink relative isolate overflow-hidden text-paper-50">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-55" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -right-40 top-24 h-[32rem] w-[32rem] rounded-full border border-gold-300/15"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -right-24 top-40 h-[24rem] w-[24rem] rounded-full border border-paper-50/8"
            aria-hidden="true"
          />

          <div className="relative mx-auto grid max-w-6xl gap-14 px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-16 lg:px-8 lg:pb-28 lg:pt-24">
            <div>
              <h1 className="lf-reveal max-w-[12ch] font-serif text-[3.15rem] font-medium leading-[0.98] tracking-[-0.04em] text-paper-50 sm:text-[4.4rem] lg:text-[5.15rem]">
                Les bonnes questions,
                <span className="mt-1 block italic text-gold-200">avant le rendez-vous.</span>
              </h1>
              <p
                className="lf-reveal mt-7 max-w-xl text-base leading-7 text-paper-100/72 sm:text-lg sm:leading-8"
                style={{ '--lf-delay': '110ms' } as React.CSSProperties}
              >
                Rassemblez les informations de votre famille, repérez ce qui reste à clarifier et préparez un dossier
                à relire avec votre notaire.
              </p>

              <div
                className="lf-reveal mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
                style={{ '--lf-delay': '200ms' } as React.CSSProperties}
              >
                <Link to="/simulateur" className="lf-btn lf-btn-primary min-h-12 px-5">
                  <Calculator size={17} aria-hidden="true" />
                  Commencer par une estimation
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/inscription" className="lf-btn lf-btn-outline-light min-h-12 px-5">
                  Préparer en famille
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>

              <div
                className="lf-reveal mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-paper-100/70"
                style={{ '--lf-delay': '280ms' } as React.CSSProperties}
              >
                <span className="inline-flex items-center gap-2">
                  <Check size={14} className="text-gold-300" aria-hidden="true" />
                  Sans compte pour commencer
                </span>
                <span className="hidden h-4 w-px bg-paper-50/15 sm:block" aria-hidden="true" />
                <span className="inline-flex items-center gap-2">
                  <Check size={14} className="text-gold-300" aria-hidden="true" />
                  Montants indicatifs, à vérifier avec un professionnel
                </span>
              </div>

              <Link
                to="/mentions-legales?tab=rgpd"
                className="lf-reveal mt-5 inline-flex min-h-11 items-center gap-2 rounded-md text-[13px] font-medium text-paper-100/70 underline decoration-paper-50/25 underline-offset-4 transition-colors hover:text-paper-50"
                style={{ '--lf-delay': '340ms' } as React.CSSProperties}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                Comprendre le partage et la confidentialité des données
              </Link>
            </div>

            {/* The dossier artifact */}
            <div className="relative mx-auto w-full max-w-[34rem] lg:ml-auto">
              <div
                className="lf-reveal-sheet absolute -right-3 -top-4 hidden h-full w-full rotate-[2.2deg] rounded-[0.9rem] border border-gold-300/35 bg-paper-50/8 sm:block"
                aria-hidden="true"
              />
              <div
                className="lf-focus-dark lf-reveal-sheet relative overflow-hidden rounded-[0.9rem] border border-gold-300/35 bg-paper-50 p-5 text-navy-900 shadow-[0_40px_90px_-32px_rgba(0,0,0,0.65)] sm:p-8"
                style={{ '--lf-delay': '150ms' } as React.CSSProperties}
              >
                <div className="pointer-events-none absolute inset-0 lf-paper-lines opacity-50" aria-hidden="true" />

                {/* Seal */}
                <div
                  className="pointer-events-none absolute -right-6 -top-6 flex h-28 w-28 rotate-[9deg] items-center justify-center rounded-full border border-seal-500/35 text-center text-[8px] font-bold uppercase leading-[1.5] tracking-[0.15em] text-seal-600/70"
                  aria-hidden="true"
                >
                  <span className="flex h-[5.25rem] w-[5.25rem] flex-col items-center justify-center rounded-full border border-seal-500/25">
                    Dossier
                    <br />
                    de travail
                  </span>
                </div>

                <div className="relative border-b border-navy-900/12 pb-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-serif text-[1.65rem] font-semibold leading-none tracking-[-0.025em] text-navy-950 sm:text-[2rem]">
                      Dossier de transmission
                    </p>
                    <span className="lf-seal border-navy-500/25 bg-paper-100 px-2.5 py-1 text-[10px] text-navy-600">
                      Aperçu illustratif
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-navy-500">Famille Moreau — préparation avant rendez-vous</p>
                </div>

                <div className="relative mt-3" role="group" aria-label="Étapes du dossier de préparation">
                  {preparationSteps.map((step, index) => {
                    const active = index === activeStep
                    return (
                      <button
                        key={step.number}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveStep(index)}
                        className={`group flex min-h-[4.25rem] w-full items-center gap-4 border-b border-navy-900/10 px-2 py-3 text-left transition-colors sm:px-3 ${
                          active ? 'bg-navy-900 text-paper-50' : 'hover:bg-paper-100/90'
                        }`}
                      >
                        <span
                          className={`font-serif text-[1.2rem] leading-none ${
                            active ? 'text-gold-300' : 'text-gold-700'
                          }`}
                        >
                          {step.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold tracking-[-0.01em] sm:text-[15px]">
                            {step.title}
                          </span>
                          <span className={`mt-0.5 block text-xs ${active ? 'text-paper-100/65' : 'text-navy-500'}`}>
                            {step.question}
                          </span>
                        </span>
                        <ArrowRight
                          size={15}
                          className={`shrink-0 transition-transform ${
                            active ? 'translate-x-0.5 text-gold-300' : 'text-navy-400 group-hover:translate-x-0.5'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )
                  })}
                </div>

                <div className="relative mt-5 min-h-[5.5rem] rounded-lg border border-navy-900/10 bg-paper-100/75 px-4 py-4" aria-live="polite">
                  <div key={currentStep.number} className="lf-step-enter">
                    <p className="font-serif text-[1.15rem] font-semibold leading-snug text-navy-900">
                      {currentStep.title}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-6 text-navy-600">{currentStep.detail}</p>
                  </div>
                </div>

                <p className="relative mt-4 text-[11px] leading-5 text-navy-500">
                  Le simulateur donne un repère indicatif. Il ne remplace ni l’analyse de votre situation ni les
                  conseils d’un notaire.
                </p>
              </div>

              <p className="mt-4 text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-paper-200/60">
                Lègue Facile · préparer avant de décider
              </p>
            </div>
          </div>
        </section>

        {/* Commitments band */}
        <section className="border-b border-navy-900/10 bg-paper-50" aria-labelledby="principles-heading">
          <h2 id="principles-heading" className="sr-only">Pourquoi préparer avec Lègue Facile</h2>
          <div className="mx-auto grid max-w-6xl divide-y divide-navy-900/10 px-4 sm:px-6 md:grid-cols-3 md:divide-x md:divide-y-0 lg:px-8">
            <div className="py-8 md:pr-8 lg:py-10">
              <h3 className="font-serif text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-navy-950">
                Commencer sans compte
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-navy-600">
                Le simulateur donne un premier repère avant toute inscription, avec ses limites visibles.
              </p>
            </div>
            <div className="py-8 md:px-8 lg:py-10">
              <h3 className="font-serif text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-navy-950">
                Préparer à plusieurs
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-navy-600">
                Les informations partagées et les points de vue personnels restent distincts dans l’espace familial.
              </p>
            </div>
            <div className="py-8 md:pl-8 lg:py-10">
              <h3 className="font-serif text-[1.35rem] font-semibold leading-tight tracking-[-0.02em] text-navy-950">
                Arriver avec un dossier
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-6 text-navy-600">
                Les hypothèses et les questions ouvertes sont conservées pour l’échange avec le notaire.
              </p>
            </div>
          </div>
        </section>

        {/* Tools editorial index */}
        <section id="outils" className="lf-paper relative scroll-mt-24 py-20 lg:py-28" aria-labelledby="tools-title">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:px-8">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2
                id="tools-title"
                className="max-w-md font-serif text-[2.35rem] font-medium leading-[1.05] tracking-[-0.035em] text-navy-950 sm:text-[3.1rem]"
              >
                Les outils pour préparer votre rendez-vous.
              </h2>
              <p className="mt-5 max-w-md text-[15px] leading-7 text-navy-600">
                Des outils pour rassembler les informations familiales, faire ressortir les points à discuter et
                préparer votre rendez-vous chez le notaire.
              </p>

              <div className="mt-9 max-w-sm rounded-xl border border-navy-900/12 bg-paper-50 p-5 shadow-sm">
                <div className="flex items-center gap-2 text-navy-900">
                  <FileText size={16} className="text-gold-700" aria-hidden="true" />
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-navy-700">
                    Ce que le dossier rassemble
                  </p>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm text-navy-700">
                  {['Structure familiale déclarée', 'Biens, dettes et documents suivis', 'Points de vue et questions ouvertes', 'Scénarios indicatifs enregistrés'].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-navy-900/10 pt-3 text-xs leading-5 text-navy-500">
                  Un dossier de préparation, pas une conclusion juridique ou fiscale.
                </p>
              </div>
            </div>

            <div className="border-t border-navy-900/15">
              {tools.map(({ icon: Icon, title, description, meta, to }) => (
                <Link
                  key={title}
                  to={to}
                  className="group grid gap-4 border-b border-navy-900/15 py-7 transition-colors hover:bg-paper-50/70 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-6 sm:px-3"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-navy-900/15 text-navy-700 transition-colors group-hover:border-gold-500/60 group-hover:bg-gold-50 group-hover:text-gold-700">
                    <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-serif text-[1.65rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950">
                        {title}
                      </h3>
                      <span className="rounded-full border border-navy-900/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-navy-500">
                        {meta}
                      </span>
                    </div>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-navy-600">{description}</p>
                  </div>
                  <span className="hidden items-center self-center text-navy-700 sm:flex">
                    <span className="mr-3 text-xs font-semibold uppercase tracking-[0.12em] text-navy-500 opacity-0 transition-opacity group-hover:opacity-100">
                      Ouvrir
                    </span>
                    <ArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Four-step journey */}
        <section
          id="parcours"
          className="relative scroll-mt-24 overflow-hidden border-y border-navy-900/10 bg-navy-50 py-20 lg:py-28"
          aria-labelledby="journey-title"
        >
          <div className="pointer-events-none absolute inset-0 lf-paper-lines opacity-45" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2
                id="journey-title"
                className="font-serif text-[2.35rem] font-medium leading-[1.05] tracking-[-0.035em] text-navy-950 sm:text-[3.1rem]"
              >
                Comment ça marche
              </h2>
              <p className="mt-4 text-[15px] leading-7 text-navy-600">
                Un parcours de préparation en quatre étapes, du premier lien familial jusqu’aux questions à poser.
              </p>
            </div>

            <ol className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
              {journeySteps.map((step) => (
                <li key={step.number} className="relative border-t border-navy-900/20 pt-6">
                  <span
                    className="absolute -top-[0.32rem] left-0 h-2.5 w-2.5 rounded-full bg-gold-500 ring-4 ring-navy-50"
                    aria-hidden="true"
                  />
                  <span className="block font-serif text-[2.4rem] font-medium leading-none tracking-[-0.03em] text-gold-600/80">
                    {step.number}
                  </span>
                  <h3 className="mt-5 font-serif text-[1.5rem] font-semibold leading-tight tracking-[-0.02em] text-navy-950">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-xs text-sm leading-6 text-navy-600">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Notary dossier */}
        <section className="lf-ink relative overflow-hidden py-20 text-paper-50 lg:py-28" aria-labelledby="dossier-title">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-45" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16 lg:px-8">
            <div>
              <h2
                id="dossier-title"
                className="max-w-xl font-serif text-[2.35rem] font-medium leading-[1.05] tracking-[-0.035em] text-paper-50 sm:text-[3.1rem]"
              >
                Arriver chez le notaire avec un dossier lisible.
              </h2>
              <p className="mt-5 max-w-lg text-[15px] leading-7 text-paper-100/70">
                Le dossier de préparation rassemble la situation déclarée, les biens, les documents suivis, les
                scénarios enregistrés et les questions à aborder. Les hypothèses et les points à vérifier y restent
                visibles.
              </p>

              <ul className="mt-8 space-y-3 text-sm text-paper-100/85">
                {[
                  'Chaque section repérée par un signet dans le PDF',
                  'Date de vérification des règles et limites du calcul rappelées',
                  'Questions ouvertes et documents manquants conservés pour l’échange',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold-300/45 text-gold-300">
                      <Check size={11} aria-hidden="true" />
                    </span>
                    <span className="leading-6">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link to="/inscription" className="lf-btn lf-btn-primary min-h-12 px-5">
                  Préparer mon dossier
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/simulateur" className="lf-btn lf-btn-outline-light min-h-12 px-5">
                  <Calculator size={16} aria-hidden="true" />
                  Tester le simulateur
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-lg">
              <div
                className="absolute -left-4 top-6 hidden h-[calc(100%-2rem)] w-full -rotate-[2.5deg] rounded-xl border border-paper-50/15 bg-paper-50/5 sm:block"
                aria-hidden="true"
              />
              <div className="relative rounded-xl border border-gold-300/25 bg-paper-50 p-6 text-navy-900 shadow-[0_36px_80px_-30px_rgba(0,0,0,0.7)] sm:p-8">
                <div className="flex items-start justify-between gap-4 border-b border-navy-900/12 pb-5">
                  <div>
                    <p className="font-serif text-[1.75rem] font-semibold leading-none tracking-[-0.025em] text-navy-950">
                      Sommaire du dossier
                    </p>
                    <p className="mt-2 text-xs text-navy-500">PDF de préparation · aperçu illustratif</p>
                  </div>
                  <FileDown size={21} className="mt-1 shrink-0 text-gold-700" aria-hidden="true" />
                </div>

                <ol className="mt-3">
                  {dossierSections.map((section, index) => (
                    <li
                      key={section}
                      className="flex min-h-[2.85rem] items-center gap-4 border-b border-navy-900/8 py-2.5 text-sm text-navy-700 last:border-b-0"
                    >
                      <span className="w-6 font-serif text-[1rem] text-gold-700">{String(index + 1).padStart(2, '0')}</span>
                      <span className="flex-1">{section}</span>
                      <span className="h-1 w-1 rounded-full bg-navy-300" aria-hidden="true" />
                    </li>
                  ))}
                </ol>

                <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-paper-100 px-4 py-3 text-xs leading-5 text-navy-600">
                  <ShieldCheck size={15} className="mt-0.5 shrink-0 text-navy-600" aria-hidden="true" />
                  Dossier de préparation à relire avec un professionnel. Il ne constitue pas une analyse juridique ou
                  fiscale personnalisée.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & data */}
        <section className="border-b border-navy-900/10 bg-paper-50 py-16 lg:py-20" aria-labelledby="trust-title">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-8">
            <div>
              <h2
                id="trust-title"
                className="max-w-md font-serif text-[2rem] font-medium leading-[1.08] tracking-[-0.03em] text-navy-950 sm:text-[2.5rem]"
              >
                Vos informations restent dans votre cercle.
              </h2>
              <Link
                to="/mentions-legales?tab=rgpd"
                className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-navy-800 underline decoration-navy-300 underline-offset-4 transition-colors hover:text-navy-950"
              >
                <ShieldCheck size={16} aria-hidden="true" />
                Lire la politique de confidentialité
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              {[
                {
                  title: 'Accès par rôle',
                  text: 'Chaque membre de l’espace famille voit les données selon les permissions qui lui sont attribuées.',
                },
                {
                  title: 'Contexte IA désactivé',
                  text: 'Le contexte familial n’est transmis à l’assistant que si vous l’activez explicitement.',
                },
                {
                  title: 'Export et suppression',
                  text: 'Le compte permet de télécharger les données applicatives et de gérer la suppression.',
                },
              ].map((item) => (
                <div key={item.title}>
                  <h3 className="font-serif text-[1.3rem] font-semibold leading-tight tracking-[-0.02em] text-navy-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-6 text-navy-600">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="lf-ink relative overflow-hidden py-20 text-paper-50 lg:py-24" aria-labelledby="cta-title">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-45" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-end gap-10 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:px-8">
            <div>
              <h2
                id="cta-title"
                className="max-w-3xl font-serif text-[2.6rem] font-medium leading-[1.02] tracking-[-0.038em] text-paper-50 sm:text-[3.6rem]"
              >
                Commencez par une estimation.
                <span className="block italic text-gold-200">Continuez avec un dossier.</span>
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-7 text-paper-100/68">
                Le simulateur est accessible sans compte. Vous pourrez ensuite créer votre espace famille pour
                préparer les informations à revoir avec un notaire.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-stretch">
              <Link to="/simulateur" className="lf-btn lf-btn-primary min-h-12 px-5">
                <Calculator size={17} aria-hidden="true" />
                Lancer le simulateur
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link to="/inscription" className="lf-btn lf-btn-outline-light min-h-12 px-5">
                Créer mon espace
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
              <p className="mt-1 text-xs leading-5 text-paper-200/60">
                Estimations indicatives. Ne remplace pas l’avis d’un notaire ou d’un professionnel compétent.
              </p>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}
