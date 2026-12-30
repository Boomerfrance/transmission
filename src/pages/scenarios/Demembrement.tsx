/**
 * Démembrement — usufruit / nue-propriété
 *
 * SEO page targeting "démembrement propriété donation usufruit" and related intents.
 * Interactive calculator using the tax engine (art. 669 CGI).
 */

import { useState } from 'react'
import SEO from '../../components/SEO'
import {
  computeDemembrement,
  TAX_RULES_VERIFIED_AT,
  fmtEUR,
  type DemembrementInput,
} from '../../lib/tax-engine'

const DEFAULT_INPUT: DemembrementInput = {
  valeurTotale: 300_000,
  ageUsufruitier: 60,
}

export default function Demembrement() {
  const [input, setInput] = useState<DemembrementInput>(DEFAULT_INPUT)
  const [result, setResult] = useState(() => computeDemembrement(input))

  const handleChange = (key: keyof DemembrementInput, value: string | number) => {
    setInput(prev => { const next = { ...prev, [key]: value }; setResult(computeDemembrement(next)); return next })
  }

  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Démembrement de propriété : usufruit et nue-propriété"
        description="Calculez le split usufruit / nue-propriété selon l'âge de l'usufruitier (barème art. 669 CGI). Simulation indicative pour donation en démembrement."
        canonical="https://transmission.app/scenarios/demembrement"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Démembrement de propriété : usufruit & nue-propriété
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            Le démembrement permet de séparer la propriété d'un bien entre l'usufruit (droit d'usage et de perception des revenus)
            et la nue-propriété (droit de disposer). La répartition dépend de l'âge de l'usufruitier selon le barème fiscal.
          </p>
        </header>

        {/* ── Calculator ── */}
        <section className="mb-12 bg-white rounded-xl border border-navy-200/40 shadow-sm p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-6">Simulateur de démembrement</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Valeur de la pleine propriété (€)
              </label>
              <input
                type="number"
                value={input.valeurTotale}
                onChange={e => handleChange('valeurTotale', Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                Valeur totale du bien avant démembrement.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-xs font-semibold text-navy-700 mb-1">
                Âge de l'usufruitier (ans)
              </label>
              <input
                type="number"
                value={input.ageUsufruitier}
                onChange={e => handleChange('ageUsufruitier', Number(e.target.value) || 60)}
                min="1" max="100"
                className="w-full rounded-lg border border-navy-200/40 bg-white px-4 py-2.5 text-sm text-navy-900 focus:ring-2 focus:ring-gold-400 focus:border-transparent outline-none"
              />
              <p className="text-[11px] text-navy-500">
                Âge de la personne qui conserve l'usufruit (souvent le donateur). Plus l'âge avance, plus l'usufruit est faible.
              </p>
            </div>
          </div>
        </section>

        {/* ── Results ── */}
        <section className="mb-12 bg-navy-50 rounded-xl border border-navy-100 p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Résultat du démembrement</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="p-6 rounded-lg border border-navy-200 bg-white">
              <div className="text-[11px] font-medium text-gold-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#d97706' }} />
                Usufruit
              </div>
              <div className="text-2xl font-serif font-semibold text-navy-900 tabular-nums">{fmtEUR(result.usufruit.valeur)}</div>
              <div className="mt-2 text-sm text-navy-600">
                Taux : {(result.usufruit.taux * 100).toFixed(0)} % de la pleine propriété
              </div>
            </div>
            <div className="p-6 rounded-lg border border-navy-200 bg-white">
              <div className="text-[11px] font-medium text-navy-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#0f2a22' }} />
                Nue-propriété
              </div>
              <div className="text-2xl font-serif font-semibold text-navy-900 tabular-nums">{fmtEUR(result.nuePropriete.valeur)}</div>
              <div className="mt-2 text-sm text-navy-600">
                Taux : {(result.nuePropriete.taux * 100).toFixed(0)} % de la pleine propriété
              </div>
            </div>
          </div>

          <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Détail du calcul (art. 669 CGI)</h3>
          <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
            {result.details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>

        {/* ── Educational content ── */}
        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">À quoi sert le démembrement ?</h2>
          <div className="space-y-4">
            {[
              {
                title: "Transmettre la nue-propriété, garder l'usufruit",
                detail: "Vous donnez la nue-propriété à vos enfants tout en conservant l'usufruit : vous continuez d'occuper le bien ou d'en percevoir les loyers. Les droits de donation ne sont calculés que sur la valeur de la nue-propriété."
              },
              {
                title: 'Droits réduits',
                detail: "Comme vous ne transmettez qu'une fraction de la pleine propriété, l'abattement de donation (100 000 € par enfant) s'applique sur une assiette plus faible, réduisant les droits."
              },
              {
                title: 'Récupération en pleine propriété',
                detail: "À l'extinction de l'usufruit (décès de l'usufruitier), la nue-propriétaire récupère la pleine propriété sans droits supplémentaires ni rappel fiscal."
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
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Passer à l'action</h2>
          <p className="text-paper-300 text-sm mb-6">
            Le démembrement est un outil puissant de transmission patrimoniale. Testez votre propre succession avec le simulateur Transmission.
          </p>
          <a
            href="/simulateur"
            className="lf-btn lf-btn-ink min-h-12 px-6"
          >
            Lancer le simulateur
          </a>
          <p className="text-[11px] text-paper-400 mt-6">
            Ce résultat ne constitue pas un conseil fiscal ou juridique. Barème art. 669 CGI vérifié le {TAX_RULES_VERIFIED_AT}.
          </p>
        </section>
      </main>
    </div>
  )
}
