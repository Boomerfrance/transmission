/**
 * Assurance-vie — transmission
 *
 * SEO page targeting "assurance-vie droits succession" and related intents.
 * Interactive calculator using the tax engine (art. 990 I & 757 B CGI).
 */

import { useState } from 'react'
import SEO from '../../components/SEO'
import {
  computeAssuranceVie,
  TAX_RULES_VERIFIED_AT,
  fmtEUR,
  type AssuranceVieInput,
} from '../../lib/tax-engine'

const DEFAULT_INPUT: AssuranceVieInput = {
  primesAvant70Ans: 200_000,
  primesApres70Ans: 50_000,
  nbBeneficiaires: 2,
  ageSouscripteur: 65,
  beneficiaireType: 'enfant',
}

export default function AssuranceVie() {
  const [input, setInput] = useState<AssuranceVieInput>(DEFAULT_INPUT)
  const [result, setResult] = useState(() => computeAssuranceVie(input))

  const handleChange = (key: keyof AssuranceVieInput, value: string | number) => {
    setInput(prev => { const next = { ...prev, [key]: value }; setResult(computeAssuranceVie(next)); return next })
  }

  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Assurance-vie et succession : transmission et fiscalité"
        description="Calculez la fiscalité de l'assurance-vie : abattement 152 500 € par bénéficiaire avant 70 ans, 30 500 € après 70 ans. Simulation indicative."
        canonical="https://transmission.app/scenarios/assurance-vie"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Assurance-vie : transmettre hors succession
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            L'assurance-vie est transmise hors succession (hors masse successorale) et bénéficie d'un cadre fiscal spécifique.
            Estimez les droits selon les primes versées avant et après 70 ans.
          </p>
        </header>

        {/* ── Calculator ── */}
        <section className="mb-12 bg-white rounded-xl border border-navy-200/40 shadow-sm p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-6">Simulateur d'assurance-vie</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Primes versées avant 70 ans (€)
              </label>
              <input
                type="number"
                value={input.primesAvant70Ans}
                onChange={e => handleChange('primesAvant70Ans', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                Abattement de 152 500 € par bénéficiaire (art. 990 I CGI).
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Nombre de bénéficiaires
              </label>
              <input
                type="number"
                value={input.nbBeneficiaires}
                onChange={e => handleChange('nbBeneficiaires', Number(e.target.value) || 1)}
                min="1"
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                L'abattement est multiplié par le nombre de bénéficiaires.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Primes versées après 70 ans (€)
              </label>
              <input
                type="number"
                value={input.primesApres70Ans}
                onChange={e => handleChange('primesApres70Ans', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                Abattement global de 30 500 €, puis barème succession (art. 757 B CGI).
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Âge du souscripteur
              </label>
              <input
                type="number"
                value={input.ageSouscripteur}
                onChange={e => handleChange('ageSouscripteur', Number(e.target.value) || 65)}
                min="18" max="120"
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                Détermine quel abattement s'applique aux primes versées.
              </p>
            </div>
          </div>
        </section>

        {/* ── Results ── */}
        <section className="mb-12 bg-navy-50 rounded-xl border border-navy-100 p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Résultat estimé</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="p-4 rounded-lg border border-navy-200 bg-white">
              <div className="text-[11px] font-medium text-navy-500 uppercase tracking-wider mb-2">Abattement total</div>
              <div className="text-xl font-serif font-semibold text-navy-900 tabular-nums">{fmtEUR(result.abattementTotal)}</div>
            </div>
            <div className="p-4 rounded-lg border border-navy-200 bg-white">
              <div className="text-[11px] font-medium text-navy-500 uppercase tracking-wider mb-2">Assiette taxable</div>
              <div className="text-xl font-serif font-semibold text-navy-900 tabular-nums">{fmtEUR(result.taxable)}</div>
            </div>
            <div className="p-4 rounded-lg border border-navy-200 bg-white">
              <div className="text-[11px] font-medium text-navy-500 uppercase tracking-wider mb-2">Droits estimés</div>
              <div className="text-xl font-serif font-semibold text-navy-900 tabular-nums">{fmtEUR(result.droits)}</div>
            </div>
          </div>

          <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Détail du calcul</h3>
          <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
            {result.details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>

        {/* ── Educational content ── */}
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Ce qu'il faut savoir</h2>
          <div className="space-y-4">
            {[
              {
                title: 'Hors succession',
                detail: 'Les capitaux décès ne rentrent pas dans la masse successorale (sauf primes manifestement exagérées).',
              },
              {
                title: 'Abattement de 152 500 €',
                detail: 'Par bénéficiaire, pour les primes versées avant les 70 ans du souscripteur.',
              },
              {
                title: 'Primes après 70 ans',
                detail: "Abattement global de 30 500 €, puis les droits de succession s'appliquent sur le surplus selon le degré de parenté.",
              },
              {
                title: 'Bénéficiaire désigné',
                detail: 'Le capital est versé à la personne désignée au contrat, indépendamment des règles successorales.',
              },
            ].map((item, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-navy-100 text-navy-700 flex items-center justify-center text-sm font-semibold">
                  {i + 1}
                </div>
                <div>
                  <div className="text-sm font-semibold text-navy-900">{item.title}</div>
                  <div className="text-sm text-navy-600">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Simuler votre succession globale</h2>
          <p className="text-paper-300 text-sm mb-6">
            Utilisez le simulateur Transmission pour estimer les droits de succession sur votre patrimoine global et préparer votre rendez-vous chez le notaire.
          </p>
          <a
            href="/simulateur"
            className="lf-btn lf-btn-ink min-h-12 px-6"
          >
            Lancer le simulateur
          </a>
          <p className="text-[11px] text-paper-400 mt-6">
            Ce résultat ne constitue pas un conseil fiscal ou juridique. Barèmes vérifiés le {TAX_RULES_VERIFIED_AT}.
          </p>
        </section>
      </main>
    </div>
  )
}
