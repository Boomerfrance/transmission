/**
 * Donation — petit-enfant
 *
 * SEO page targeting the "donation petit-enfant droits" search intent.
 * Shows the abattement de 31 865 € (donation) and the barème, plus a CTA.
 */

import SEO from '../../components/SEO'
import {
  ABATTEMENTS_DONATION,
  BAREME_LIGNE_DIRECTE,
  TAX_RULES_VERIFIED_AT,
  fmtEUR,
} from '../../lib/tax-engine'

export default function DonationPetitEnfant() {
  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Donation à un petit-enfant : abattement 31 865 € et barème"
        description="Donation à un petit-enfant : abattement de 31 865 € par grand-parent, barème en ligne directe. Simulation indicative sans compte."
        canonical="https://transmission.app/scenarios/donation-petit-enfant"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Donner à un petit-enfant : combien et à quel coût ?
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            Chaque grand-parent peut donner jusqu’à
            <strong className="text-navy-900">{fmtEUR(ABATTEMENTS_DONATION.petit_enfant)}</strong> à chaque petit-enfant sans droits de donation, tous les 15 ans.
            Au-delà, le barème en ligne directe s’applique.
          </p>
        </header>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Abattement et barème</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white rounded-xl border border-navy-200/40 p-6 shadow-sm">
              <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">Abattement donation (15 ans)</h3>
              <p className="text-sm text-navy-700 mb-2">
                <strong className="text-navy-900">{fmtEUR(ABATTEMENTS_DONATION.petit_enfant)}</strong> par petit-enfant et par grand-parent
              </p>
              <p className="text-xs text-navy-500">
                Renouvelable tous les 15 ans. Deux grands-parents = double abattement par petit-enfant.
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
                  {BAREME_LIGNE_DIRECTE.map((tran, i) => {
                    const from = i === 0 ? 0 : BAREME_LIGNE_DIRECTE[i - 1].seuil + 1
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
            Barème CGI article 757, vérifié le {TAX_RULES_VERIFIED_AT}. Les dons 790 G et 790 A bis restent hors rappel ordinaire.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Exemple : 50 000 € à un petit-enfant</h2>
          <div className="bg-navy-50 rounded-xl border border-navy-100 p-6">
            <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
              <li>Montant donné : <strong>{fmtEUR(50000)}</strong></li>
              <li>Abattement appliqué : <strong>{fmtEUR(ABATTEMENTS_DONATION.petit_enfant)}</strong></li>
              <li>Part taxable : <strong>{fmtEUR(50000 - ABATTEMENTS_DONATION.petit_enfant)}</strong></li>
              <li>
                Droits estimés : <strong className="text-navy-900">{fmtEUR(1820)}</strong> (~5 % sur la part taxable)
              </li>
            </ul>
          </div>
        </section>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Faire votre propre simulation</h2>
          <p className="text-paper-300 text-sm mb-6">
            Entrez le montant, choisissez “petit-enfant” comme bénéficiaire et obtenez une estimation précise des droits de donation.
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
