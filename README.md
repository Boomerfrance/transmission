# Transmission — préparation de la transmission patrimoniale

Application en français pour aider une famille à rassembler ses informations et préparer un échange avec un notaire. Les simulateurs et l’assistant fournissent des estimations et de l’information générale, pas un avis juridique, fiscal ou financier personnalisé.

## Fonctionnalités disponibles

### Pages publiques

- `/` — page d’accueil
- `/simulateur` — estimations de droits de succession et de donation
- `/comparateur` — comparateur « Et si… ? » de deux scénarios côte à côte (donation/succession, pleine propriété/démembrement, assurance-vie avant/après 70 ans)
- `/blog` et `/blog/:slug` — articles publiés
- `/mentions-legales` — mentions légales

### Espace connecté

- `/tableau-de-bord` — synthèse et accès aux outils
- `/canvas-familial` — questionnaire de préparation familiale
- `/arbre-familial` — membres et liens familiaux
- `/patrimoine` — inventaire des biens et dettes
- `/documents` — suivi des documents et dépôt de fichiers
- `/checklist` — étapes de préparation
- `/assistant` — conversations avec l’assistant
- `/invitations` — invitations à collaborer sur une famille
- `/dossier` — aperçu et export PDF de préparation
- `/rendez-vous-notaire` — préparation du rendez-vous notaire : points de vigilance, questions à poser, documents à apporter, notes et fiche de rendez-vous exportable en PDF ou imprimable (enregistrement local dans le navigateur)
- `/echeancier` — suivi de la déclaration de succession et des rappels
- `/frise-transmission` — frise des abattements de donation sur 15 ans, simulation « Et si je donnais maintenant ? » et export PDF
- `/compte` — informations sur les données et suppression du compte
- `/admin` — fonctions d’administration

Les routes de connexion, inscription et récupération de mot de passe sont `/connexion`, `/inscription`, `/mot-de-passe-oublie` et `/reinitialiser-mot-de-passe`.

## Stack

| Couche | Technologie |
| --- | --- |
| Frontend | Vite, React 19, TypeScript, Tailwind CSS v4 |
| Routing | React Router v7 |
| API | Fonctions serverless Vercel |
| Base de données | PostgreSQL sur Neon, Drizzle ORM |
| Authentification | JWT applicatif et connexion Auth0 |
| Courriel | Resend si configuré |
| Assistant | API OpenRouter si configurée |

## Configuration locale

Prérequis : Node.js compatible avec Vite 6 et npm.

```bash
npm install
npm run dev
```

Configurer les variables nécessaires dans `.env.local` (ne pas versionner de secrets) :

- `DATABASE_URL` — connexion PostgreSQL Neon
- `JWT_SECRET` — secret aléatoire d’au moins 32 octets pour signer les JWT applicatifs; générer avec `openssl rand -base64 48`. L’API refuse l’authentification si cette variable manque ou est trop courte.
- `OPENROUTER_API_KEY` — nécessaire aux réponses de l’assistant
- `RESEND_API_KEY` — nécessaire à l’envoi réel des courriels
- `FROM_EMAIL` — expéditeur Resend facultatif
- `AUTH0_DOMAIN` et `AUTH0_CLIENT_ID` — facultatifs, des valeurs par défaut sont présentes dans le code
- `VITE_API_URL` — URL de l’API facultative, `/api` par défaut
- `VITE_AUTH0_DOMAIN` et `VITE_AUTH0_CLIENT_ID` — configuration Auth0 du frontend

Le fichier `.env.example` liste les variables d’environnement sans contenir de secrets. Le schéma canonique est défini sous `src/lib/db/schema.ts` et réexporté par `api/_lib/schema.ts` pour les fonctions serverless. Les commandes Drizzle sont `npm run db:generate`, `npm run db:migrate`, `npm run db:push` et `npm run db:studio`. Avant d’utiliser le nouvel ancrage nominatif de l’arbre, appliquer le script additif `drizzle/0001_family_reference_person.sql` à la base cible vérifiée; il conserve le premier titulaire enregistré dans l’historique de transfert lorsque son compte existe encore et signale les familles dont l’historique enregistré rend l’ancien ancrage incertain. Le script additif `drizzle/0002_transmission_tables.sql` crée les tables de l’échéancier, du partage notaire, de l’achat du dossier complet et de la frise de transmission; vérifier la base cible avant de l’appliquer.

```bash
npm run build
npm run lint
```

## Données et confidentialité

Les comptes, familles, membres, biens, réponses partagées et réponses personnelles au Canvas, documents, conversations, notifications, échéancier et dons saisis dans la frise de transmission sont stockés dans PostgreSQL. Les membres invités peuvent ajouter, modifier ou supprimer uniquement leur propre point de vue personnel au Canvas; les réponses communes et les autres données de famille restent non modifiables pour eux. Les réponses personnelles sont visibles par les membres de la famille et restent dans l’espace si leur auteur le quitte; la suppression du compte anonymise l’auteur. Elles sont incluses dans l’export JSON et exclues du contexte envoyé à l’assistant. Le jeton de session est conservé dans `localStorage` sous la clé `transmission_token`. Les fichiers déposés sont encodés en base64 dans la table des documents; l’API limite leur taille à environ 2 Mo. Les conversations de l’assistant sont enregistrées en base. Les informations et notes du rendez-vous notaire restent dans le `localStorage` du navigateur, scoped à l’utilisateur et à la famille; le Dossier Notaire demeure la source de vérité.

Pour répondre à une question, le backend de l’assistant ajoute au contexte des informations de compte et de famille, des membres, des biens et certaines réponses du questionnaire. Quand l’assistant est activé, ce contexte et le message sont transmis au fournisseur configuré via OpenRouter. Ne saisissez pas de données sensibles dont le partage avec ce fournisseur ne serait pas souhaité.

Quand Resend n’est pas configuré, les courriels ne sont pas envoyés : un message de simulation est écrit dans les journaux du serveur. Consultez [docs/PRIVACY.md](docs/PRIVACY.md) pour les limites de confidentialité visibles dans le code et les sujets à confirmer avant une mise en production.

La page `/compte` permet de télécharger un export JSON du compte, de l’espace familial accessible et des données personnelles incluses dans l’export. Les pièces jointes n’y figurent pas; elles restent téléchargeables séparément dans `/documents`. Le dossier PDF est une synthèse de préparation, pas un export complet des données.

La suppression d’un compte membre retire son accès à la famille, supprime ses conversations et notifications personnelles, et retire ses attributions aux contributions partagées. Les informations familiales communes restent dans l’espace. Un propriétaire peut transférer la propriété à un membre existant après une nouvelle vérification de son compte; il conserve alors le rôle éditeur. Sans transfert, la suppression d’un propriétaire est bloquée si d’autres membres ont accès à sa famille. La suppression du compte d’un propriétaire seul supprime aussi les données de sa famille.

## Déploiement

Le dépôt contient `vercel.json` et les routes API sont prévues pour les fonctions serverless Vercel. Le déploiement dépend d’une configuration de projet Vercel, des variables d’environnement et d’une base PostgreSQL accessibles dans l’environnement cible. Avant de déployer le Canvas avec les réponses personnelles, appliquer le schéma Drizzle au bon environnement avec `npm run db:push` afin de créer `canvas_responses`; vérifier la base cible avant cette commande.

## Limites de l’estimation fiscale

Les calculs sont des estimations simplifiées. Les simulateurs et le PDF peuvent intégrer les donations ordinaires antérieures saisies pour chaque bénéficiaire, dans la limite du rappel fiscal de quinze ans; les droits payés sont déclaratifs et les régimes 790 G et 790 A bis sont traités séparément. Le PDF permet de sélectionner des membres classés comme petits-enfants, frères ou sœurs, neveux ou nièces, ou autres bénéficiaires. Il ne détermine pas s’ils héritent légalement et utilise des parts simplifiées; représentation, dispositions testamentaires et liquidation du régime matrimonial ne sont pas modélisées. Les entrées incomplètes ou de régime inconnu empêchent le téléchargement. L’option d’usufruit du conjoint est limitée aux cas déclarés où tous les enfants sont communs. Un partenaire PACS n’hérite pas automatiquement; les legs testamentaires ne sont pas simulés. Lisez les hypothèses avec chaque résultat et faites valider votre situation par un notaire ou un professionnel compétent.

Références consultées le 24 décembre 2026 : [impots.gouv.fr — calcul des droits de succession](https://www.impots.gouv.fr/particulier/questions/comment-dois-je-calculer-les-droits-de-succession) et [Code civil, article 757](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087).
