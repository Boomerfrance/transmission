# Données et confidentialité — état du code

Cette note décrit les comportements visibles dans le code du dépôt. Elle ne constitue pas une politique de confidentialité ni une analyse de conformité juridique.

## Données traitées

Le schéma PostgreSQL prévoit des données de compte (nom, email, empreinte du mot de passe, rôle), familles et membres, inventaire de biens, réponses partagées et réponses personnelles au Canvas, documents, checklist, invitations, notifications, conversations et événements d’activité familiaux. Un membre invité peut ajouter, modifier ou supprimer uniquement ses propres réponses personnelles au Canvas; il ne peut pas modifier les réponses communes ni les autres données familiales. Les réponses personnelles sont visibles par les membres de l’espace familial; elles restent dans cet espace si leur auteur le quitte. La suppression du compte anonymise l’auteur mais conserve la réponse avec la famille; la suppression de la famille supprime ces réponses. Le JSON d’export du compte inclut les réponses personnelles. Elles ne sont pas incluses dans le contexte envoyé à l’assistant IA. Ces règles sont annoncées à côté du formulaire de réponse.

Les événements d’activité enregistrent seulement une action générique (ajout, modification, suppression), un type d’objet, un identifiant technique, l’auteur et la date; ils ne copient pas les noms saisis, montants, titres de documents ou réponses. Ils restent avec la famille jusqu’à sa suppression. La suppression d’un compte retire son attribution personnelle tout en conservant les événements partagés; la suppression de la famille les supprime. L’export JSON inclut ces événements. Les fichiers de documents sont stockés comme contenu base64 dans la base; l’API limite le contenu encodé à environ 3 000 000 caractères, soit environ 2 Mo de fichier. Les conversations contiennent des messages au format JSON.

Le jeton JWT côté navigateur est conservé dans `localStorage`. Toute personne pouvant exécuter du JavaScript dans l’origine de l’application pourrait potentiellement lire ce jeton; il faut donc éviter les injections et limiter les dépendances/frontends compromis.

Les JWT applicatifs et les liens de réinitialisation de mot de passe sont signés avec `JWT_SECRET`. L’API refuse les requêtes d’authentification quand le secret manque ou contient moins de 32 octets; aucun secret de développement fixe ne sert de repli.

## Services externes

- Le message et l’historique de conversation sont transmis à OpenRouter quand `OPENROUTER_API_KEY` est configurée. Le contexte de famille, membres, biens et réponses partagées du Canvas est ajouté uniquement si l’utilisateur active l’option dans l’assistant. Si ce contexte ne peut pas être chargé, l’API refuse l’envoi à OpenRouter et le message reste dans le champ de saisie pour réessayer. Les réponses personnelles du Canvas sont exclues du contexte. Le code choisit un fournisseur/modèle via OpenRouter; le dépôt ne documente pas les conditions de conservation du fournisseur final.
- Les courriels transitent par Resend si `RESEND_API_KEY` est configurée. Le journal applicatif ne reproduit plus le destinataire, le sujet, le contenu ou le corps d’erreur du fournisseur.
- Les noms et liens intégrés aux gabarits de courriel sont échappés avant insertion dans le HTML.
- Auth0 est utilisé pour l’authentification fédérée si cette voie est configurée. Les identifiants de domaine/client sont présents comme valeurs par défaut dans le code.
- Les données applicatives sont stockées dans PostgreSQL Neon via `DATABASE_URL`.

## Rétention annoncée par les fournisseurs (vérifiée le 24 décembre 2026)

Ces durées décrivent les pages publiques des fournisseurs, pas les réglages effectifs du compte de déploiement. Vérifier les offres et paramètres du compte avant de les reprendre dans une information destinée aux utilisateurs.

- **Neon** : l’historique PostgreSQL pour la restauration dans le temps est annoncé par défaut à 6 heures sur Free et un jour sur les offres payantes; les plafonds annoncés sont 7 jours sur Launch et 30 jours sur Scale. Neon décrit séparément des versions de stockage conservées 30 jours pour sa propre reprise interne, sans les présenter comme une restauration accessible au client. [Historique et restauration Neon](https://neon.com/docs/introduction/branching) · [Sécurité et sauvegardes Neon](https://neon.com/docs/security/security-overview).
- **Vercel** : la documentation annonce des journaux d’exécution conservés une heure sur Hobby, un jour sur Pro et trois jours sur Enterprise; Observability Plus annonce 30 jours. Les journaux de build sont annoncés comme conservés indéfiniment par la page des limites. [Journaux d’exécution](https://vercel.com/docs/logs/runtime) · [Limites de journaux](https://vercel.com/docs/limits).
- **Auth0** : la conservation des journaux dépend de l’offre; la documentation affiche de 1 à 30 jours selon le forfait. [Conservation des journaux Auth0](https://auth0.com/docs/deploy-monitor/logs/log-data-retention).
- **Resend** : la documentation annonce 30 jours pour les emails et journaux des offres Free, Pro et Scale, avec une conservation différente pour Enterprise. La suppression de compte annoncée prend 7 jours et les copies de sauvegarde expirent ensuite sous 7 jours. Resend indique que les données client sont hébergées aux États-Unis, même si la région d’envoi est choisie en Europe. [RGPD et rétention Resend](https://resend.com/security/gdpr).
- **OpenRouter** : sa documentation dit ne pas journaliser par défaut le contenu des requêtes/réponses, mais conserve des métadonnées de requête; les fournisseurs de modèles en aval ont chacun leurs règles. L’appel actuel de l’application ne transmet pas `provider.zdr`, donc le code ne force pas un routage ZDR. Les conversations restent aussi stockées dans la base de l’application. [Aide OpenRouter sur la journalisation](https://openrouter.ai/support) · [Routage et contrôle ZDR](https://openrouter.ai/docs/guides/routing/provider-selection).

Les fichiers versionnés ne permettent pas de vérifier les paramètres effectifs des projets Neon et Vercel, du tenant Auth0, de l’équipe Resend, ni le modèle et les paramètres OpenRouter choisis en production. Ces pages ne suffisent donc pas à établir les durées réellement appliquées, les régions de traitement ni le transfert juridique correspondant pour le service déployé.

## Limites à traiter avant une mise en production

La page « Compte et données » permet de télécharger un export JSON du compte, de l’espace familial accessible, des conversations personnelles et des notifications. Les pièces jointes de documents ne sont pas incluses dans cet export JSON; elles se téléchargent depuis la page Documents. L’export PDF est une synthèse de préparation, pas un export technique exhaustif.

La page « Compte et données » permet désormais de demander la suppression du compte après confirmation exacte de l’adresse et nouvelle vérification du mot de passe, ou d’un jeton Auth0 signé dont l’identité, l’adresse vérifiée et l’heure d’authentification récente correspondent au compte. Un membre invité quitte l’espace partagé; ses historiques d’assistant et notifications sont supprimés et ses attributions de contribution sont retirées. Les informations familiales partagées restent en place. Le propriétaire peut transférer l’espace à un membre existant après nouvelle vérification du compte; il conserve alors un accès éditeur. Sans transfert, un propriétaire ne peut supprimer son compte que si aucun autre membre n’a accès à sa famille. Si ce contrôle échoue, l’opération entière est annulée.

Cette implémentation ne définit pas de durée générale de conservation ni d’effacement immédiat des sauvegardes fournisseur. Vérifier les paramètres réels, contrats/DPA, régions, transferts et sous-traitants de Neon, Vercel, Auth0, Resend et OpenRouter avant publication d’une politique complète. L’export PDF est une synthèse de préparation, pas un export technique exhaustif de toutes les données du compte.

Ne déposer que les documents nécessaires et ne pas inclure de données sensibles dans l’assistant sans avoir vérifié les conditions applicables du fournisseur sélectionné.
