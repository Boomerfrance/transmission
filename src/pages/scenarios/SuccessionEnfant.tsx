/**
 * Succession — enfant
 *
 * SEO page targeting the "droits de succession enfant" search intent.
 * Shows the live barème (from the tax engine) and a CTA to the simulator.
 */

import SEO from '../../components/SEO'
import {
  ABATTEMENTS_SUCCESSION,
  BAREME_LIGNE_DIRECTE,
  TAX_RULES_VERIFIED_AT,
  fmtEUR,
} from '../../lib/tax-engine'

export default function SuccessionEnfant() {
  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Droits de succession enfant : barème, abattement et simulation"
        description="Calculez les droits de succession pour un enfant : abattement de 100 000 €, barème ligne directe de 5 % à 45 %. Simulation indicative et gratuite sans compte."
        canonical="https://transmission.app/scenarios/succession-enfant"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Droits de succession : que paie un enfant ?
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            En ligne directe, chaque enfant bénéficie d’un abattement de
            <strong className="text-navy-900">{fmtEUR(ABATTEMENTS_SUCCESSION.enfant)}</strong> avant application du barème
            des droits de succession. Voici les tranches applicables et une estimation indicative.
          </p>
        </header>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Barème en ligne directe (enfants)</h2>
          <div className="rounded-xl border border-navy-200/40 bg-white shadow-sm overflow-hidden">
            <table className="w-full text-left text-navy-800">
              <thead>
                <tr className="border-b border-navy-100 bg-paper-50">
                  <th className="px-6 py-4 text-xs font-semibold text-navy-600 uppercase tracking-wider">
                    Part taxable (après abattement)
                  </th>
                  <th className="px-6 py-4 text-xs font-semibold text-navy-600 uppercase tracking-wider text-right">
                    Taux d’imposition
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100">
                {BAREME_LIGNE_DIRECTE.map((tran, i) => {
                  const from = i === 0 ? 0 : BAREME_LIGNE_DIRECTE[i - 1].seuil + 1
                  const to = tran.seuil === Infinity ? '∞' : fmtEUR(tran.seuil)
                  return (
                    <tr key={i}>
                      <td className="px-6 py-3 text-sm">
                        {fmtEUR(from)} – {to}
                      </td>
                      <td className="px-6 py-3 text-sm font-semibold text-right tabular-nums">
                        {(tran.taux * 100).toFixed(0)} %
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-navy-600 leading-relaxed">
            Barème CGI article 757, vérifié le {TAX_RULES_VERIFIED_AT}. Les montants sont indicatifs et
            dépendent de votre situation personnelle (régime matrimonial, donations antérieures, etc.).
          </p>
        </section>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Exemple rapide</h2>
          <div className="bg-navy-50 rounded-xl border border-navy-100 p-6">
            <p className="text-sm text-navy-700 mb-4">
              Vous transmettez <strong>{fmtEUR(200000)}</strong> à un enfant :
            </p>
            <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
              <li>Abattement enfant : {fmtEUR(ABATTEMENTS_SUCCESSION.enfant)} (déjà soustrait)</li>
              <li>Part taxable : {fmtEUR(100000)}</li>
              <li>
                Droits estimés :{' '}
                <strong className="text-navy-900">{fmtEUR(15932)}</strong> (5 % sur les 8 072 € premiers + 10 % sur les 4 037 € suivants + 15 % sur le reste)
              </li>
              <li>Taux effectif : <strong className="text-navy-900">~8 %</strong> du montant brut</li>
            </ul>
          </div>
        </section>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Faire votre propre simulation</h2>
          <p className="text-paper-300 text-sm mb-6">
            Entrez votre montant et votre structure familiale pour obtenir une estimation personnalisée des droits de succession, sans créer de compte.
          </p>
          <a
            href="/simulateur"
            className="lf-btn lf-btn-ink min-h-12 px-6"
          >
            Lancer le simulateur
          </a>
          <p className="text-[11px] text-paper-400 mt-6">
            Ce résultat ne constitue pas un conseil fiscal ou juridique. Vérifiez votre situation avec un notaire.
          </p>
        </section>
      </main>
    </div>
  )
}
