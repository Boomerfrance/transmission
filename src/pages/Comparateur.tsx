/**
 * Comparateur « Et si… ? » — side-by-side consequences of two scenarios using
 * the shared tax engine: donation vs succession, full ownership vs demembrement,
 * and assurance-vie before vs after 70. Framed as consequences, not optimization.
 *
 * Route: /comparateur (public)
 */

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  GitCompareArrows,
  HeartPulse,
  Home,
  Info,
  Landmark,
  Milestone,
  Scale,
} from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'
import SEO from '../components/SEO'
import { analytics } from '../lib/analytics'
import { fmtEUR, fmtPct, TAX_RULES_VERIFIED_AT } from '../lib/tax-engine'
import {
  compareAssuranceVieBeforeAfter70,
  compareDonationVsSuccession,
  comparePleineProprieteVsDemembrement,
  type ComparedScenario,
  type ComparatorMode,
} from '../lib/scenario-comparator'

const MODES: {
  id: ComparatorMode
  label: string
  description: string
  icon: typeof Scale
}[] = [
  {
    id: 'donation_succession',
    label: 'Donation ou succession',
    description: 'Comparer un même montant donné maintenant ou transmis plus tard.',
    icon: Scale,
  },
  {
    id: 'pleine_propriete_demembrement',
    label: 'Pleine propriété ou démembrement',
    description: 'Mesurer l’effet de conserver l’usufruit du bien donné.',
    icon: Home,
  },
  {
    id: 'assurance_vie_70',
    label: 'Assurance-vie avant ou après 70 ans',
    description: 'Voir l’écart d’abattement selon l’âge des versements.',
    icon: HeartPulse,
  },
]

const MAX_AMOUNT = 100_000_000

function clampAmount(raw: string): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return 0
  return Math.max(0, Math.min(MAX_AMOUNT, Math.round(parsed)))
}

function clampInteger(raw: string, min: number, max: number): number {
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return min
  return Math.max(min, Math.min(max, Math.round(parsed)))
}

function formatRate(rate: number): string {
  return fmtPct(rate)
}

export default function Comparateur() {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const [mode, setMode] = useState<ComparatorMode>('donation_succession')

  const [donationInput, setDonationInput] = useState({
    montant: 300_000,
    nbEnfants: 2,
  })
  const [demembrementInput, setDemembrementInput] = useState({
    valeurTotale: 300_000,
    ageDonateur: 60,
    nbEnfants: 1,
  })
  const [assuranceInput, setAssuranceInput] = useState({
    capital: 300_000,
    nbBeneficiaires: 2,
  })

  const comparison = useMemo(() => {
    if (mode === 'donation_succession') {
      return compareDonationVsSuccession({ ...donationInput, date: today })
    }
    if (mode === 'pleine_propriete_demembrement') {
      return comparePleineProprieteVsDemembrement({ ...demembrementInput, date: today })
    }
    return compareAssuranceVieBeforeAfter70(assuranceInput)
  }, [mode, donationInput, demembrementInput, assuranceInput, today])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      analytics.comparatorSimulated({ mode })
    }, 500)
    return () => window.clearTimeout(timer)
  }, [mode, donationInput, demembrementInput, assuranceInput, comparison.unsupportedReason])

  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Comparateur de scénarios « Et si… ? »"
        description="Comparez les conséquences de deux scénarios de transmission : donation ou succession, pleine propriété ou démembrement, assurance-vie avant ou après 70 ans. Estimations indicatives."
        canonical="https://transmission.app/comparateur"
      />
      <PublicHeader tone="dark" />

      <main id="contenu" className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
      {/* Hero */}
      <header className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8">
        <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-700">
          <GitCompareArrows size={14} aria-hidden="true" />
          Comparateur « Et si… ? »
        </p>
        <h1 className="max-w-3xl font-serif text-3xl font-semibold leading-tight tracking-[-0.02em] text-navy-950 sm:text-4xl">
          Voir les conséquences, pas optimiser.
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-600 sm:text-[15px]">
          Mettez deux options côte à côte pour comprendre ce qui change : droits estimés, valeur
          transmise et net perçu par bénéficiaire. Les calculs s’appuient sur le moteur fiscal de
          l’application et restent des estimations à vérifier avec un notaire.
        </p>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-navy-100 pt-4 text-xs text-navy-600">
          <span>3 comparaisons disponibles</span>
          <span>Barèmes vérifiés le <strong className="font-semibold text-navy-900">{TAX_RULES_VERIFIED_AT}</strong></span>
          <span>Estimation indicative, sans recommandation patrimoniale</span>
        </div>
      </header>

      {/* Mode selector */}
      <section aria-labelledby="comparator-mode-heading">
        <div className="mb-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-700">Choisir la comparaison</p>
          <h2 id="comparator-mode-heading" className="mt-1 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
            Que voulez-vous comparer ?
          </h2>
        </div>
        <div role="group" aria-label="Comparaison à afficher" className="grid gap-3 md:grid-cols-3">
          {MODES.map(({ id, label, description, icon: Icon }) => {
            const active = mode === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(id)}
                className={`flex min-h-11 flex-col rounded-2xl border p-4 text-left transition-colors sm:p-5 ${
                  active
                    ? 'border-gold-400 bg-gold-50/70 shadow-sm'
                    : 'border-navy-200/50 bg-white hover:border-gold-300 hover:bg-paper-50'
                }`}
              >
                <span className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full ${
                  active ? 'bg-gold-500 text-navy-950' : 'bg-navy-100 text-navy-700'
                }`}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-navy-950">{label}</span>
                <span className="mt-1 text-xs leading-relaxed text-navy-600">{description}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Inputs */}
      <section
        className="rounded-2xl border border-navy-200/50 bg-white p-6 shadow-sm sm:p-8"
        aria-labelledby="comparator-inputs-heading"
      >
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="comparator-inputs-heading" className="font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
              Données de la comparaison
            </h2>
            <p className="mt-1 text-sm text-navy-600">{comparison.question}</p>
          </div>
          <p className="text-xs text-navy-500">Les résultats se mettent à jour automatiquement.</p>
        </div>

        {mode === 'donation_succession' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="comparator-amount" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Montant à transmettre (€)
              </label>
              <input
                id="comparator-amount"
                type="number"
                min={0}
                max={MAX_AMOUNT}
                step={1_000}
                inputMode="numeric"
                value={donationInput.montant}
                onChange={(event) => setDonationInput({
                  ...donationInput,
                  montant: clampAmount(event.target.value),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-amount-help"
              />
              <p id="comparator-amount-help" className="mt-1 text-xs text-navy-600">
                Valeur totale transmise en pleine propriété, répartie à parts égales entre les enfants.
              </p>
            </div>
            <div>
              <label htmlFor="comparator-children" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Nombre d’enfants bénéficiaires
              </label>
              <input
                id="comparator-children"
                type="number"
                min={1}
                max={20}
                step={1}
                inputMode="numeric"
                value={donationInput.nbEnfants}
                onChange={(event) => setDonationInput({
                  ...donationInput,
                  nbEnfants: clampInteger(event.target.value, 1, 20),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-children-help"
              />
              <p id="comparator-children-help" className="mt-1 text-xs text-navy-600">
                Hypothèse simplifiée : enfants à parts égales, sans conjoint survivant ni autre héritier.
              </p>
            </div>
          </div>
        )}

        {mode === 'pleine_propriete_demembrement' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="comparator-property-value" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Valeur du bien (€)
              </label>
              <input
                id="comparator-property-value"
                type="number"
                min={0}
                max={MAX_AMOUNT}
                step={1_000}
                inputMode="numeric"
                value={demembrementInput.valeurTotale}
                onChange={(event) => setDemembrementInput({
                  ...demembrementInput,
                  valeurTotale: clampAmount(event.target.value),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-property-value-help"
              />
              <p id="comparator-property-value-help" className="mt-1 text-xs text-navy-600">
                Valeur fiscale du bien en pleine propriété, avant démembrement.
              </p>
            </div>
            <div>
              <label htmlFor="comparator-donor-age" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Âge du donateur (ans)
              </label>
              <input
                id="comparator-donor-age"
                type="number"
                min={18}
                max={100}
                step={1}
                inputMode="numeric"
                value={demembrementInput.ageDonateur}
                onChange={(event) => setDemembrementInput({
                  ...demembrementInput,
                  ageDonateur: clampInteger(event.target.value, 18, 100),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-donor-age-help"
              />
              <p id="comparator-donor-age-help" className="mt-1 text-xs text-navy-600">
                Âge de l’usufruitier selon le barème de l’article 669 CGI.
              </p>
            </div>
            <div>
              <label htmlFor="comparator-demembrement-children" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Nombre d’enfants bénéficiaires
              </label>
              <input
                id="comparator-demembrement-children"
                type="number"
                min={1}
                max={20}
                step={1}
                inputMode="numeric"
                value={demembrementInput.nbEnfants}
                onChange={(event) => setDemembrementInput({
                  ...demembrementInput,
                  nbEnfants: clampInteger(event.target.value, 1, 20),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-demembrement-children-help"
              />
              <p id="comparator-demembrement-children-help" className="mt-1 text-xs text-navy-600">
                Abattement de 100 000 € appliqué par enfant.
              </p>
            </div>
          </div>
        )}

        {mode === 'assurance_vie_70' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="comparator-capital" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Capital versé (€)
              </label>
              <input
                id="comparator-capital"
                type="number"
                min={0}
                max={MAX_AMOUNT}
                step={1_000}
                inputMode="numeric"
                value={assuranceInput.capital}
                onChange={(event) => setAssuranceInput({
                  ...assuranceInput,
                  capital: clampAmount(event.target.value),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-capital-help"
              />
              <p id="comparator-capital-help" className="mt-1 text-xs text-navy-600">
                Même capital versé en une fois, comparé avant et après 70 ans, sans rendement.
              </p>
            </div>
            <div>
              <label htmlFor="comparator-beneficiaries" className="mb-1.5 block text-xs font-semibold text-navy-700">
                Nombre de bénéficiaires désignés
              </label>
              <input
                id="comparator-beneficiaries"
                type="number"
                min={1}
                max={20}
                step={1}
                inputMode="numeric"
                value={assuranceInput.nbBeneficiaires}
                onChange={(event) => setAssuranceInput({
                  ...assuranceInput,
                  nbBeneficiaires: clampInteger(event.target.value, 1, 20),
                })}
                className="lf-input min-h-11 px-3 py-2 text-sm tabular-nums"
                aria-describedby="comparator-beneficiaries-help"
              />
              <p id="comparator-beneficiaries-help" className="mt-1 text-xs text-navy-600">
                Bénéficiaires désignés : enfants, parts égales.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Results */}
      <section aria-labelledby="comparator-results-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-700">Côte à côte</p>
            <h2 id="comparator-results-heading" className="mt-1 font-serif text-2xl font-semibold tracking-[-0.02em] text-navy-950">
              {comparison.title}
            </h2>
          </div>
          <p className="text-xs text-navy-600">Date de référence : {comparison.referenceDate}</p>
        </div>

        {comparison.unsupportedReason ? (
          <p className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
            <Info size={16} className="mt-0.5 flex-none" aria-hidden="true" />
            {comparison.unsupportedReason}
          </p>
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              {comparison.scenarios.map((scenario, index) => (
                <ScenarioCard key={scenario.id} scenario={scenario} index={index} />
              ))}
            </div>

            <div className="lf-ink rounded-2xl p-5 text-paper-50 shadow-sm sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300">Lecture d’ensemble</p>
              <p className="mt-2 font-serif text-xl font-semibold tracking-[-0.01em] text-paper-50" role="status" aria-live="polite">
                {comparison.differenceDroits === 0
                  ? 'Aucun écart de droits dans cette hypothèse simplifiée.'
                  : `Écart de droits : ${comparison.differenceDroits > 0 ? '+' : '−'}${fmtEUR(Math.abs(comparison.differenceDroits))} pour le second scénario.`}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-paper-100/80">
                {comparison.lecture.map((line) => (
                  <li key={line} className="flex gap-2.5">
                    <ArrowLeftRight size={14} className="mt-1 flex-none text-gold-300" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-paper-50/10 pt-3 text-xs leading-relaxed text-paper-100/60">
                Comparaison indicative fondée sur les données saisies et le moteur fiscal. Elle ne
                constitue pas une recommandation patrimoniale, fiscale ou juridique.
              </p>
            </div>
          </>
        )}
      </section>

      {/* Hypotheses */}
      <section
        className="rounded-2xl border border-navy-200/60 bg-paper-50 p-5 sm:p-6"
        aria-labelledby="comparator-hypotheses-heading"
      >
        <h2 id="comparator-hypotheses-heading" className="flex items-center gap-2 font-serif text-lg font-semibold text-navy-950">
          <Info size={17} className="text-gold-700" aria-hidden="true" />
          Hypothèses et limites
        </h2>
        {comparison.hypotheses.length > 0 && (
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-navy-700">
            {comparison.hypotheses.map((hypothesis) => (
              <li key={hypothesis}>{hypothesis}</li>
            ))}
          </ul>
        )}
        <p className="mt-4 border-t border-navy-200/60 pt-3 text-xs leading-relaxed text-navy-600">
          Barèmes et règles intégrés au moteur fiscal, vérifiés le {TAX_RULES_VERIFIED_AT}. Ce
          comparateur montre des conséquences possibles sur des hypothèses simplifiées ; il ne
          remplace ni l’analyse de votre situation ni l’avis d’un notaire.
        </p>
      </section>

      {/* Next steps */}
      <section className="rounded-2xl border border-gold-200/70 bg-paper-50 p-5 sm:p-6" aria-labelledby="comparator-next-heading">
        <h2 id="comparator-next-heading" className="flex items-center gap-2 font-serif text-lg font-semibold text-navy-950">
          <Landmark size={17} className="text-gold-700" aria-hidden="true" />
          Pour aller plus loin
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-600">
          Ces montants sont un point de départ pour préparer la discussion. Complétez votre
          situation familiale et vos dons déjà consentis, puis emportez les questions utiles chez le
          notaire.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/frise-transmission" className="lf-btn lf-btn-ink min-h-11 px-4 text-sm">
            <Milestone size={16} aria-hidden="true" />
            Suivre mes dons sur 15 ans
          </Link>
          <Link to="/simulateur" className="lf-btn lf-btn-outline-ink min-h-11 px-4 text-sm">
            <Calculator size={16} aria-hidden="true" />
            Ouvrir le simulateur complet
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </section>
      </main>

      <PublicFooter />
    </div>
  )
}

function ScenarioCard({ scenario, index }: { scenario: ComparedScenario; index: number }) {
  return (
    <article className="flex flex-col rounded-2xl border border-navy-200/50 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-700">
          Scénario {index === 0 ? 'A' : 'B'}
        </p>
        <h3 className="mt-1 font-serif text-xl font-semibold tracking-[-0.02em] text-navy-950">{scenario.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-navy-600">{scenario.subtitle}</p>
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy-500">Droits estimés</p>
        <p className="mt-1 font-serif text-4xl font-semibold leading-none tracking-[-0.03em] text-navy-950">
          {fmtEUR(scenario.droits)}
        </p>
        <p className="mt-1 text-xs text-navy-600">
          {formatRate(scenario.tauxEffectif)} de la valeur transmise
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg border border-navy-100 bg-paper-50 px-3 py-2">
          <dt className="text-[11px] text-navy-600">Valeur transmise</dt>
          <dd className="mt-0.5 font-semibold text-navy-950 tabular-nums">{fmtEUR(scenario.valeurTransmise)}</dd>
        </div>
        <div className="rounded-lg border border-navy-100 bg-paper-50 px-3 py-2">
          <dt className="text-[11px] text-navy-600">Net transmis</dt>
          <dd className="mt-0.5 font-semibold text-navy-950 tabular-nums">{fmtEUR(scenario.netTransmis)}</dd>
        </div>
        <div className="col-span-2 rounded-lg border border-navy-100 bg-paper-50 px-3 py-2">
          <dt className="text-[11px] text-navy-600">Net par bénéficiaire</dt>
          <dd className="mt-0.5 font-semibold text-navy-950 tabular-nums">{fmtEUR(scenario.netParBeneficiaire)}</dd>
        </div>
      </dl>

      <ul className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-navy-700">
        {scenario.details.map((detail) => (
          <li key={detail} className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-gold-500" aria-hidden="true" />
            <span>{detail}</span>
          </li>
        ))}
      </ul>
    </article>
  )
}
