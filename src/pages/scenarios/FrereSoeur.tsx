/**
 * Succession — frère / sœur
 *
 * SEO page targeting "succession frère sœur droits" and "héritage entre frères et sœurs" intents.
 * Frère/sœur succession: abattement 15 932 €, barème 35 % / 45 %.
 */

import SEO from '../../components/SEO'
import {
  ABATTEMENTS_SUCCESSION,
  BAREME_FRERE_SOEUR,
  TAX_RULES_VERIFIED_AT,
  fmtEUR,
} from '../../lib/tax-engine'

export default function FrereSoeur() {
  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Succession entre frère et sœur : barème 35 % et abattement 15 932 €"
        description="Héritage entre frère et sœur : abattement de 15 932 €, barème 35 % puis 45 %. Simulation indicative des droits de succession."
        canonical="https://transmission.app/scenarios/frere-soeur"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Succession entre frère et sœur : quels droits ?
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            En l’absence de conjoint, d’enfants ou de parents, la succession revient aux frères et sœurs. Ils bénéficient d’un abattement de
            <strong className="text-navy-900">{fmtEUR(ABATTEMENTS_SUCCESSION.frere_soeur)}</strong> chacun, puis d’un barème spécifique de 35 % et 45 %.
          </p>
        </header>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Abattement et barème frère / sœur</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-xl border border-navy-200/40 p-6 shadow-sm">
              <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Abattement (par frère ou sœur)</h3>
              <p className="text-sm text-navy-700 mb-2">
                <strong className="text-navy-900">{fmtEUR(ABATTEMENTS_SUCCESSION.frere_soeur)}</strong>
              </p>
              <p className="text-xs text-navy-500">
                Soustrait de la part brute de chaque frère ou sœur avant application du barème.
              </p>
            </div>
            <div className="rounded-xl border border-navy-200/40 bg-white overflow-hidden shadow-sm">
              <table className="w-full text-left text-navy-800">
                <thead>
                  <tr className="border-b border-navy-100 bg-paper-50">
                    <th className="px-6 py-4 text-xs font-semibold text-navy-600 uppercase tracking-wider">
                      Part taxable (après abattement)
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-navy-600 uppercase tracking-wider text-right">
                      Taux
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {BAREME_FRERE_SOEUR.map((tran, i) => {
                    const from = i === 0 ? 0 : BAREME_FRERE_SOEUR[i - 1].seuil + 1
                    const to = tran.seuil === Infinity ? '∞' : fmtEUR(tran.seuil)
                    return (
                      <tr key={i}>
                        <td className="px-6 py-3 text-sm">{fmtEUR(from)} – {to}</td>
                        <td className="px-6 py-3 text-sm font-semibold text-right tabular-nums">
                          {(tran.taux * 100).toFixed(0)} %
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-sm text-navy-600 leading-relaxed">
            Barème CGI article 777, vérifié le {TAX_RULES_VERIFIED_AT}. Les neveux et nièces (représentation) suivent un barème différent.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Exemple : 80 000 € à un frère ou sœur</h2>
          <div className="bg-navy-50 rounded-xl border border-navy-100 p-6">
            <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
              <li>Part brute : <strong>{fmtEUR(80000)}</strong></li>
              <li>Abattement : <strong>{fmtEUR(ABATTEMENTS_SUCCESSION.frere_soeur)}</strong></li>
              <li>Part taxable : <strong>{fmtEUR(80000 - ABATTEMENTS_SUCCESSION.frere_soeur)}</strong></li>
              <li>
                Droits estimés : <strong className="text-navy-900">{fmtEUR(21280)}</strong> (35 % sur les 24 430 € premiers + 45 % sur le reste)
              </li>
            </ul>
          </div>
        </section>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Faire votre propre simulation</h2>
          <p className="text-paper-300 text-sm mb-6">
            Entrez le montant de la succession et choisissez “frère / sœur” comme bénéficiaire pour obtenir une estimation personnalisée.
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
