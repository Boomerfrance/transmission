/**
 * Assurance-vie — transmission
 *
 * SEO page targeting "assurance-vie droits succession" and related intents.
 * Notes: assurance-vie is NOT yet modeled in the tax engine — this page is educational
 * with a CTA to the simulator for what we can compute.
 */

import SEO from '../../components/SEO'
import { TAX_RULES_VERIFIED_AT, fmtEUR } from '../../lib/tax-engine'

export default function AssuranceVie() {
  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Assurance-vie et succession : transmission et fiscalité"
        description="L’assurance-vie bénéficie d’un abattement de 152 500 € par bénéficiaire hors succession. Transmission, fiscalité et abattement expliqués."
        canonical="https://transmission.app/scenarios/assurance-vie"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Assurance-vie : transmettre hors succession
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            L’assurance-vie est transmise hors succession (hors masse successorale) et bénéficie d’un cadre fiscal spécifique, notamment un abattement de
            <strong className="text-navy-900">{fmtEUR(152500)}</strong> par bénéficiaire pour les primes versées avant 70 ans.
          </p>
        </header>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Ce qu’il faut savoir</h2>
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
                detail: 'Abattement global de 30 500 €, puis les droits de succession s’appliquent sur le surplus selon le degré de parenté.',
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

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 mb-12">
          <h3 className="font-serif text-lg font-semibold text-navy-900 mb-3">
            ⚠️ Non encore modélisé dans le simulateur
          </h3>
          <p className="text-sm text-navy-700 mb-4">
            L’estimation de la fiscalité de l’assurance-vie n’est pas encore intégrée au simulateur Transmission. Les règles ci-dessus sont indicatives et vérifiées le {TAX_RULES_VERIFIED_AT}.
          </p>
          <p className="text-sm text-navy-600">
            Pour une estimation précise de votre contrat, consultez un notaire ou votre assureur.
          </p>
        </div>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Simuler votre succession globale</h2>
          <p className="text-paper-300 text-sm mb-6">
            Utilisez le simulateur Transmission pour estimer les droits de succession sur votre patrimoine global (hors assurance-vie pour l’instant) et préparer votre rendez-vous chez le notaire.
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
