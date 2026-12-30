/**
 * Don familial — article 790 G du CGI
 *
 * SEO page targeting "don familial 790 G" and "don d'argent exonéré" search intents.
 */

import SEO from '../../components/SEO'
import { TAX_RULES_VERIFIED_AT, fmtEUR } from '../../lib/tax-engine'

// Don familial 790 G: 31 865 € exemption, donor < 65 ans, donee majeur
export default function DonFamilial790G() {
  return (
    <div className="lf-paper min-h-screen">
      <SEO
        title="Don familial 790 G : donation d’argent exonérée de droits"
        description="Le don familial (article 790 G du CGI) permet de donner 31 865 € exonérés de droits de donation, sous conditions d’âge du donateur et de majorité du donataire."
        canonical="https://transmission.app/scenarios/don-familial-790g"
      />

      <main className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 pb-24">
        <header className="mb-12">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-navy-950 leading-tight mb-4">
            Don familial : donner 31 865 € sans payer de droits
          </h1>
          <p className="text-lg text-navy-600 leading-relaxed">
            Le don familial (article 790 G du CGI) permet de donner une somme d’argent exonérée de droits de donation à un enfant, petit-enfant ou arrière-petit-enfant majeur, sous conditions.
          </p>
        </header>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Les conditions du don familial</h2>
          <div className="space-y-4">
            {[
              {
                title: 'Donateur âgé de moins de 65 ans',
                detail: 'Au jour du don, le donateur doit avoir moins de 65 ans.',
              },
              {
                title: 'Donataire majeur',
                detail: 'Le bénéficiaire (enfant, petit-enfant ou arrière-petit-enfant) doit être majeur le jour du don.',
              },
              {
                title: 'Montant limité',
                detail: 'Jusqu’à {montant} par donateur et par bénéficiaire, renouvelable tous les 15 ans.'
                  .replace('{montant}', fmtEUR(31865)),
              },
              {
                title: 'Somme d’argent uniquement',
                detail: 'Le don doit être une somme d’argent (virement, chèque, espèces), pas un bien immobilier ou des valeurs mobilières.',
              },
              {
                title: 'Déclaration obligatoire',
                detail: 'Le don doit être déclaré à l’administration fiscale (formulaire 2735) même s’il est exonéré.',
              },
            ].map((item, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-gold-100 text-gold-700 flex items-center justify-center text-sm font-semibold">
                  {i + 1}
                </div>
                <div>
                  <div className="text-sm font-semibold text-navy-900">{item.title}</div>
                  <div className="text-sm text-navy-600">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-navy-600 leading-relaxed">
            Règles vérifiées le {TAX_RULES_VERIFIED_AT}. Ce dispositif est distinct de l’abattement classique de donation et peut se combiner avec celui-ci.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="font-serif text-2xl font-semibold text-navy-950 mb-4">Exemple : deux parents donnent à un enfant</h2>
          <div className="bg-navy-50 rounded-xl border border-navy-100 p-6">
            <ul className="list-disc list-inside text-sm text-navy-700 space-y-2">
              <li>Chaque parent peut donner <strong>{fmtEUR(31865)}</strong> exonéré à l’enfant</li>
              <li>Total transmis sans droits : <strong className="text-navy-900">{fmtEUR(63730)}</strong></li>
              <li>Au-delà, l’abattement classique enfant ({fmtEUR(100000)}) s’applique sur le reste</li>
            </ul>
          </div>
        </section>

        <section className="bg-ink rounded-2xl border border-paper-50/10 p-6 sm:p-8 text-paper-50">
          <h2 className="font-serif text-2xl font-semibold text-paper-50 mb-4">Faire votre propre simulation</h2>
          <p className="text-paper-300 text-sm mb-6">
            Testez différents montants de donation et voyez combien de droits vous pourriez économiser avec le don familial et les abattements classiques.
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
