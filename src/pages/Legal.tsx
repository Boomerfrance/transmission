import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Shield, FileText, Scale } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import PublicFooter from '../components/PublicFooter'

type Tab = 'mentions' | 'cgu' | 'rgpd'

export default function Legal() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab: Tab = requestedTab === 'cgu' || requestedTab === 'rgpd' ? requestedTab : 'mentions'

  const tabs: { id: Tab; label: string; shortLabel: string; icon: React.ElementType }[] = [
    { id: 'mentions', label: 'Mentions légales', shortLabel: 'Mentions', icon: FileText },
    { id: 'cgu', label: "CGU", shortLabel: 'CGU', icon: Scale },
    { id: 'rgpd', label: 'Politique de confidentialité', shortLabel: 'Confidentialité', icon: Shield },
  ]

  return (
    <div className="min-h-screen bg-paper-100">
      <PublicHeader tone="dark" />

      <main id="contenu">
        <section className="lf-ink relative isolate overflow-hidden text-paper-50">
          <div className="pointer-events-none absolute inset-0 lf-ledger-lines opacity-50" aria-hidden="true" />
          <div className="relative mx-auto max-w-3xl px-4 pb-12 pt-12 sm:px-6 sm:pb-14 sm:pt-16 lg:px-8">
            <Link
              to="/"
              className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-paper-100/65 transition-colors hover:text-paper-50"
            >
              <ArrowLeft size={15} aria-hidden="true" /> Retour à l’accueil
            </Link>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-300/85">Informations</p>
            <h1 className="mt-4 font-serif text-[2.4rem] font-medium leading-[1.04] tracking-[-0.035em] text-paper-50 sm:text-[3.25rem]">
              Transparence <span className="italic text-gold-200">&amp; cadre d’utilisation</span>
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-7 text-paper-100/68">
              Mentions légales, conditions d’utilisation et informations sur la confidentialité des données.
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          <div className="mb-8 flex flex-col gap-1 rounded-xl border border-navy-900/10 bg-paper-50 p-1.5 shadow-sm sm:flex-row" role="group" aria-label="Documents légaux">
            {tabs.map((t) => {
              const Icon = t.icon
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSearchParams(t.id === 'mentions' ? {} : { tab: t.id })}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-navy-900 text-paper-50'
                      : 'text-navy-600 hover:bg-paper-100 hover:text-navy-950'
                  }`}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span className="sm:hidden">{t.shortLabel}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              )
            })}
          </div>

          <div className="rounded-xl border border-navy-900/10 bg-paper-50 p-6 shadow-sm sm:p-10">
            {tab === 'mentions' && <MentionsLegales />}
            {tab === 'cgu' && <CGU />}
            {tab === 'rgpd' && <RGPD />}
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="font-serif text-[1.35rem] font-semibold leading-tight text-navy-950 mt-9 mb-3 first:mt-0">{children}</h2>
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[15px] leading-7 text-navy-700 mb-3.5">{children}</p>
}

function MentionsLegales() {
  return (
    <>
      <h1 className="font-serif text-[1.9rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950 mb-5">Mentions légales</h1>

      <Heading>Éditeur du site</Heading>
      <P>
        Lègue Facile est édité par [Nom de la société], [forme juridique], au capital de [montant] €.<br />
        Siège social : [adresse]<br />
        RCS : [ville] [numéro]<br />
        N° TVA intracommunautaire : [numéro]<br />
        Directeur de la publication : [nom]<br />
        Email : contact@leguefacile.fr
      </P>

      <Heading>Hébergement</Heading>
      <P>
        Ce site est hébergé par Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis.<br />
        La base de données est hébergée par Neon Inc. (PostgreSQL managé). La région effectivement utilisée pour la base et les fonctions serveur dépend des paramètres des projets de déploiement; elle doit être confirmée dans les comptes des prestataires.
      </P>

      <Heading>Propriété intellectuelle</Heading>
      <P>
        L'ensemble du contenu de ce site (textes, graphismes, logos, icônes, images, logiciels) est protégé par le droit
        d'auteur et le droit des marques. Toute reproduction ou représentation, en tout ou partie, sans autorisation
        préalable est interdite.
      </P>

      <Heading>Limitation de responsabilité</Heading>
      <P>
        Les simulations fiscales et les informations fournies par Lègue Facile sont données à titre indicatif et ne
        constituent pas un conseil juridique, fiscal ou patrimonial. Elles ne se substituent en aucun cas à la
        consultation d'un notaire, avocat ou conseiller en gestion de patrimoine. Lègue Facile ne saurait être tenu
        responsable des décisions prises sur la base des informations fournies.
      </P>
    </>
  )
}

function CGU() {
  return (
    <>
      <h1 className="font-serif text-[1.9rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950 mb-5">Conditions Générales d'Utilisation</h1>
      <P><em>Dernière mise à jour : juillet 2026</em></P>

      <Heading>1. Objet</Heading>
      <P>
        Les présentes conditions générales d'utilisation (« CGU ») régissent l'accès et l'utilisation de la plateforme
        Lègue Facile, accessible à l'adresse https://leguefacile.fr (le « Service »). En créant un compte, vous acceptez
        sans réserve les présentes CGU.
      </P>

      <Heading>2. Description du service</Heading>
      <P>
        Lègue Facile est une plateforme numérique d'aide à la préparation de la transmission patrimoniale. Elle propose
        notamment : un simulateur fiscal (succession et donation), une cartographie du patrimoine, un arbre familial,
        un assistant IA, la gestion de documents et un export de dossier pour le notaire.
      </P>
      <P>
        <strong>Important :</strong> Lègue Facile n'est pas un cabinet de conseil juridique ou fiscal. Les résultats
        des simulations sont fournis à titre informatif uniquement et ne constituent pas un conseil personnalisé.
      </P>

      <Heading>3. Inscription et compte</Heading>
      <P>
        L'utilisateur s'engage à fournir des informations exactes et à maintenir la confidentialité de ses identifiants.
        Tout accès au Service avec vos identifiants est réputé effectué par vous-même.
      </P>

      <Heading>4. Données personnelles</Heading>
      <P>
        Le traitement des données personnelles est décrit dans notre Politique de confidentialité, accessible depuis
        l'onglet dédié. En utilisant le Service, vous consentez au traitement de vos données conformément à cette
        politique.
      </P>

      <Heading>5. Propriété intellectuelle</Heading>
      <P>
        Les contenus générés par l'utilisateur (patrimoine, données familiales, documents) restent sa propriété.
        L'utilisateur accorde à Lègue Facile une licence limitée d'utilisation de ces données pour le fonctionnement
        du Service.
      </P>

      <Heading>6. Responsabilité</Heading>
      <P>
        Lègue Facile met en œuvre les moyens raisonnables pour assurer la disponibilité et la sécurité du Service, sans
        obligation de résultat. En aucun cas Lègue Facile ne pourra être tenu responsable des dommages indirects liés
        à l'utilisation du Service.
      </P>

      <Heading>7. Résiliation</Heading>
      <P>
        L'utilisateur peut supprimer son compte à tout moment. Lègue Facile se réserve le droit de suspendre ou
        supprimer un compte en cas de violation des présentes CGU.
      </P>

      <Heading>8. Droit applicable</Heading>
      <P>
        Les présentes CGU sont régies par le droit français. Tout litige sera soumis aux tribunaux compétents de Paris.
      </P>
    </>
  )
}

function RGPD() {
  return (
    <>
      <h1 className="font-serif text-[1.9rem] font-semibold leading-tight tracking-[-0.025em] text-navy-950 mb-5">Politique de confidentialité</h1>
      <P><em>Informations sur les traitements visibles dans l’application — mises à jour le 24 décembre 2026.</em></P>

      <Heading>1. Responsable du traitement</Heading>
      <P>
        L’identité juridique et l’adresse du responsable du traitement doivent être renseignées par l’éditeur de Lègue Facile.
        Pour toute question, contactez contact@leguefacile.fr.
      </P>

      <Heading>2. Données collectées</Heading>
      <P>Selon les fonctionnalités utilisées, l’application traite notamment :</P>
      <ul className="list-disc list-inside text-[15px] leading-7 text-navy-700 mb-3 space-y-1.5 ml-2 marker:text-gold-600">
        <li><strong>Compte :</strong> nom, adresse email, rôle et empreinte du mot de passe pour les comptes concernés</li>
        <li><strong>Espace familial :</strong> noms, liens et années de naissance déclarés, biens, dettes, réponses partagées et points de vue individuels au Canvas, checklist et activité de l’espace</li>
        <li><strong>Scénarios de succession enregistrés :</strong> date de référence, patrimoine net, bénéficiaires sélectionnés, dons antérieurs déclarés, déclarations d’éligibilité à l’abattement handicap et résultat indicatif. Ils sont enregistrés dans l’espace familial.</li>
        <li><strong>Documents :</strong> nom, catégorie, notes et fichier téléversé</li>
        <li><strong>Assistant :</strong> messages et réponses des conversations</li>
        <li><strong>Services techniques :</strong> les services d’hébergement, d’authentification, d’email et d’IA peuvent traiter des données techniques selon leur configuration et leurs propres conditions</li>
      </ul>

      <Heading>3. Finalités du traitement</Heading>
      <P>Vos données sont traitées pour :</P>
      <ul className="list-disc list-inside text-[15px] leading-7 text-navy-700 mb-3 space-y-1.5 ml-2 marker:text-gold-600">
        <li>Fournir et personnaliser le Service (simulations, assistant IA, dossier notaire)</li>
        <li>Gérer votre compte et vos invitations familiales</li>
        <li>Améliorer le Service et corriger les bugs</li>
        <li>Respecter nos obligations légales</li>
      </ul>

      <Heading>4. Base légale</Heading>
      <P>
        La base légale applicable à chaque finalité doit être précisée par le responsable du traitement. Le code de l’application ne permet pas de confirmer les bases légales, les durées ni les modalités de consentement retenues pour le service déployé.
      </P>

      <Heading>5. Partage des données</Heading>
      <P>
        Vos données ne sont jamais vendues. Elles peuvent être partagées avec :
      </P>
      <ul className="list-disc list-inside text-[15px] leading-7 text-navy-700 mb-3 space-y-1.5 ml-2 marker:text-gold-600">
        <li><strong>Vercel</strong> — hébergement de l’application et de ses fonctions serveur</li>
        <li><strong>Neon</strong> — base PostgreSQL utilisée pour les données applicatives</li>
        <li><strong>Auth0</strong> — authentification fédérée lorsque cette option est utilisée</li>
        <li><strong>OpenRouter et le fournisseur du modèle choisi</strong> — lorsque l’assistant est utilisé, le message et l’historique de conversation sont transmis pour produire la réponse. Le contexte de l’espace familial (nom, membres, biens et réponses partagées du Canvas) n’est transmis que si vous activez cette option dans l’assistant. Les points de vue personnels du Canvas n’y sont pas inclus.</li>
        <li><strong>Resend</strong> — si le service d’email est configuré, l’adresse destinataire et le contenu du message transactionnel (par exemple une invitation ou un lien de réinitialisation)</li>
      </ul>
      <P>
        Les membres de votre famille invités ont accès aux données partagées dans votre espace familial, selon les
        permissions attribuées à leur compte. Un membre peut ajouter, modifier ou supprimer uniquement son propre point de vue personnel dans le Canvas; les réponses communes et les autres données restent non modifiables. Les réponses et points de vue Canvas sont visibles aux membres de cet espace. Les points de vue personnels restent dans l’espace si leur auteur le quitte; la suppression de son compte anonymise son attribution. Les scénarios enregistrés dans l’espace familial sont visibles par les personnes qui y ont accès. Les conversations de l’assistant sont également enregistrées dans la base de l’application.
      </P>

      <Heading>6. Durée de conservation</Heading>
      <P>
        L’application ne définit pas de durée générale de conservation. Une demande de suppression efface les enregistrements applicatifs visés par le code; les journaux, sauvegardes ou copies détenus par les fournisseurs dépendent de leurs paramètres et contrats. Aucun délai global de 30 jours ne peut être confirmé à partir du dépôt.
      </P>

      <Heading>7. Vos droits (RGPD)</Heading>
      <P>Conformément au Règlement Général sur la Protection des Données, vous disposez des droits suivants :</P>
      <ul className="list-disc list-inside text-[15px] leading-7 text-navy-700 mb-3 space-y-1.5 ml-2 marker:text-gold-600">
        <li><strong>Droit d'accès</strong> — obtenir une copie de vos données</li>
        <li><strong>Droit de rectification</strong> — corriger des données inexactes</li>
        <li><strong>Droit à l'effacement</strong> — demander la suppression de vos données</li>
        <li><strong>Droit à la portabilité</strong> — recevoir vos données dans un format structuré</li>
        <li><strong>Droit d'opposition</strong> — vous opposer à certains traitements</li>
        <li><strong>Droit de retrait du consentement</strong> — à tout moment</li>
      </ul>
      <P>
        L’export JSON est disponible dans « Compte et données »; les pièces jointes doivent être téléchargées séparément dans « Documents ». Pour exercer un droit ou poser une question, contactez <strong>contact@leguefacile.fr</strong>.
      </P>

      <Heading>8. Sécurité</Heading>
      <P>
        L’application utilise le hachage bcrypt pour les mots de passe, des jetons JWT à durée limitée et des contrôles
        d’accès aux espaces familiaux. Le chiffrement des données au repos et les paramètres de transport dépendent des
        services et de la configuration de l’environnement de déploiement; ils doivent être vérifiés pour l’instance
        utilisée. Les documents téléversés sont stockés dans la base de données et ne sont pas chiffrés de bout en bout
        par l’application.
      </P>

      <Heading>9. Contact</Heading>
      <P>
        Pour toute question relative à vos données personnelles, contactez <strong>contact@leguefacile.fr</strong>. La désignation et les coordonnées d’un éventuel délégué à la protection des données doivent être confirmées par l’éditeur.
      </P>
      <P>
        Vous pouvez également adresser une réclamation à la CNIL : <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className="underline decoration-gold-500/60 underline-offset-4 text-navy-800 hover:text-navy-950">www.cnil.fr</a>.
      </P>
    </>
  )
}
