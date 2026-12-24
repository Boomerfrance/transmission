# Demande de revue professionnelle — simulateur de transmission

**Destinataire :** notaire ou professionnel du droit fiscal français

**Version examinée :** état du simulateur au 24 décembre 2026

**Objet :** valider les règles et les limites présentées par le simulateur de succession et de donation de Transmission

## Pourquoi nous sollicitons cette revue

Transmission aide une famille à préparer une discussion patrimoniale et notariale. Le simulateur produit des estimations simplifiées à partir des informations saisies. Il ne détermine pas les droits civils des héritiers, ne remplace pas la liquidation d’une succession et ne constitue pas un conseil juridique ou fiscal.

Nous souhaitons faire vérifier les règles actuellement codées, les cas où le produit doit s’abstenir de chiffrer, ainsi que les formulations affichées à l’écran et dans le dossier PDF. Les réponses et corrections du professionnel seront traitées comme la référence de cette revue; les éléments ci-dessous décrivent le comportement actuel du logiciel et ne préjugent pas de sa justesse.

## Périmètre du simulateur

### Succession

- L’utilisateur saisit une masse successorale nette et indique les bénéficiaires et leur nombre.
- Le calcul applique des abattements et des barèmes progressifs selon les catégories prises en charge.
- Pour un conjoint marié avec descendants, le simulateur propose le quart en pleine propriété ou, si tous les enfants sont communs, l’option en usufruit. Si au moins un enfant n’est pas commun, le scénario simplifié impose le quart en pleine propriété.
- Pour l’usufruit, le simulateur utilise un barème par âge pour estimer usufruit et nue-propriété, puis calcule les droits des enfants sur la valeur retenue pour leur nue-propriété.
- En l’absence de descendants, le simulateur n’affiche pas d’estimation chiffrée pour la part du conjoint : il ne recueille pas les informations nécessaires sur les ascendants survivants et la dévolution civile.
- Les historiques de donations antérieures sont saisis séparément par enfant et par autre bénéficiaire simulé. Le rappel fiscal dépend de la date de référence choisie. Les règles de représentation et la qualité civile d’héritier ne sont pas déterminées par le logiciel.
- Dans le dossier PDF, l’utilisateur choisit les autres bénéficiaires à inclure parmi les petits-enfants, frères ou sœurs, neveux ou nièces et autres personnes. Leurs parts sont réparties dans un scénario simplifié et hypothétique; les liens familiaux non reconnus ne sont pas chiffrés.

### Donation

- Le simulateur prend en charge les catégories enfant, petit-enfant, arrière-petit-enfant, frère ou sœur, neveu ou nièce, conjoint et autre.
- Il applique l’abattement ordinaire et le barème correspondant à la catégorie sélectionnée.
- Il peut afficher séparément l’exonération du don familial de somme d’argent de l’article 790 G du CGI pour un enfant, petit-enfant ou arrière-petit-enfant. L’utilisateur confirme les conditions du dispositif et déclare l’utilisation antérieure de cette exonération.
- Le modèle suppose un seul donateur, mais recueille les dons antérieurs séparément pour chaque donataire. Les donations ordinaires de moins de quinze ans sont rappelées et les droits déjà payés sont pris en compte. Les régimes 790 G et 790 A bis sont traités séparément; le calcul ne remplace pas la reconstitution notariale complète.

## Cas reproductibles à contrôler

Merci de confirmer les résultats, le raisonnement juridique et les hypothèses pour chaque cas. Si une entrée est insuffisante ou si le cas ne devrait pas être chiffré, indiquez les informations à demander ou le message à afficher.

| Réf. | Situation saisie | Résultat actuel / point à vérifier |
| --- | --- | --- |
| S1 | Succession nette de 200 000 €, deux enfants, aucun conjoint | 100 000 € par enfant; assiette après abattement nulle; 0 € de droits estimés. Vérifier arrondis et présentation. |
| S2 | Succession nette de 200 000 €, un enfant, aucun conjoint | Part de 200 000 €, abattement de 100 000 €, assiette de 100 000 €; droits estimés à 18 194 €. Vérifier tarif et arrondi. |
| S3 | Succession nette de 1 000 000 €, conjoint marié, un enfant commun, option pleine propriété | 250 000 € au conjoint et 750 000 € à l’enfant avant abattement. Confirmer l’option et les assiettes fiscales. |
| S4 | Même situation, option usufruit, conjoint âgé de 65 ans | Le logiciel retient 40 % d’usufruit et 60 % de nue-propriété. Confirmer l’articulation de l’option civile, la valorisation fiscale et la part taxable de l’enfant. |
| S5 | Succession nette de 1 000 000 €, conjoint marié, au moins un enfant non commun | Le logiciel impose le scénario simplifié du quart en pleine propriété au conjoint et répartit les trois quarts restants aux enfants. Confirmer les conditions et limites. |
| S6 | Conjoint survivant, aucun descendant déclaré | Le logiciel ne calcule aucun montant et signale que les ascendants survivants sont nécessaires. Confirmer que cette abstention est adaptée et préciser les données minimales à demander. |
| S7 | Succession de 300 000 €, sans conjoint ni enfant, un frère et un neveu sélectionnés dans le PDF, historiques distincts | Le PDF répartit la masse de façon hypothétique entre les bénéficiaires sélectionnés et applique l’historique propre à chacun. Confirmer que le caractère hypothétique et les exclusions de liens non reconnus sont assez visibles. |
| S8 | Succession sans descendant ni conjoint, une sœur sélectionnée sans confirmation de l’exonération | Le logiciel s’abstient de chiffrer tant que les conditions personnelles de l’exonération ne sont pas déclarées. Confirmer les trois conditions et le message d’abstention. |
| S9 | Succession avec patrimoine déclaré, mais aucun bénéficiaire d’une catégorie prise en charge | Le logiciel n’affiche pas de montant estimé et demande d’ajouter un bénéficiaire pris en charge ou de faire établir la dévolution par un notaire. Confirmer ce comportement. |
| D1 | Donation de 31 865 € à un petit-enfant, sans option 790 G | Le logiciel applique l’abattement ordinaire de donation de 31 865 €. Confirmer le montant, le délai de rappel et le calcul. |
| D2 | Don d’argent de 63 730 € à un petit-enfant; conditions de l’article 790 G confirmées; aucune utilisation antérieure | Le logiciel cumule l’abattement ordinaire de 31 865 € et l’exonération 790 G de 31 865 €, donnant une assiette taxable nulle. Confirmer cumul, conditions, déclaration et affichage. |
| D3 | Même don, avec 10 000 € d’exonération 790 G déjà utilisée pour ce couple donateur-donataire sur la période concernée | Le logiciel limite l’exonération restante à 21 865 €. Confirmer l’imputation et la façon de recueillir l’historique. |
| D4 | Donation à un arrière-petit-enfant | Le logiciel retient un abattement ordinaire de 5 310 € et applique le barème en ligne directe. Confirmer ces deux règles et leur affichage. |

## Questions de validation

1. **Conjoint survivant et descendants.** Les scénarios S3 à S5 traduisent-ils correctement les droits légaux du conjoint dans leur périmètre annoncé? Quelles réserves faut-il apporter concernant les biens existants au décès, les biens propres/communs, le régime matrimonial, le testament et la donation entre époux?
2. **Usufruit.** Le barème par âge et l’assiette utilisée pour calculer les droits des enfants sont-ils adaptés au scénario décrit? Le produit doit-il distinguer plus explicitement la part civile de la valorisation fiscale?
3. **Abattements et catégories.** Confirmez les montants actuellement codés pour successions et donations, notamment ligne directe, petit-enfant, arrière-petit-enfant, frère/sœur, neveu/nièce, conjoint/PACS et personne handicapée. Signalez les différences entre donation et succession.
4. **Rappel fiscal de 15 ans.** Quelles donations antérieures doivent être demandées pour calculer correctement l’abattement disponible et les tranches? Le modèle actuel doit-il être présenté uniquement comme une estimation brute tant que cet historique n’est pas recueilli?
5. **Représentation.** Quelles règles de représentation et de partage d’abattement faut-il traiter? Le produit doit-il s’abstenir de chiffrer ces situations jusqu’à implémentation?
6. **Don familial de sommes d’argent (CGI, art. 790 G).** Confirmez les bénéficiaires admissibles, conditions d’âge, pleine propriété, plafond de 31 865 €, renouvellement, cumul avec les abattements ordinaires, déclaration dans le mois et prise en compte des dons antérieurs. Le parcours de saisie actuel est-il suffisamment clair?
7. **Autres catégories et exonérations.** Vérifiez les taux et abattements des frères/sœurs, neveux/nièces et autres bénéficiaires, ainsi que l’exonération éventuelle d’un frère ou d’une sœur et l’abattement handicap. Quelles conditions ne doivent pas être résumées dans un simple choix de catégorie?
8. **Informations à demander.** Quelles données sont indispensables avant toute estimation : régime matrimonial, origine des biens, ascendants survivants, testament, donations passées, assurance-vie, dettes, démembrements, actifs professionnels ou résidence principale?
9. **Vocabulaire et restitution.** Les expressions « droits estimés », « part taxable », « usufruit » et « exonération du don familial » sont-elles exactes et compréhensibles? Quelles mentions doivent apparaître près du résultat et dans le PDF?
10. **Autres erreurs ou omissions.** Identifiez toute règle absente, exception importante, date d’effet, source officielle ou cas de test supplémentaire à intégrer avant de présenter les résultats comme fiables.

## Format de réponse proposé

Vous pouvez annoter directement ce document ou répondre dans le tableau ci-dessous. Pour chaque point, merci d’indiquer **validé**, **à corriger** ou **hors périmètre**, puis la règle à appliquer, sa source et, si possible, un exemple chiffré.

| Réf. / question | Avis (validé / à corriger / hors périmètre) | Correction ou précision | Source / date d’effet |
| --- | --- | --- | --- |
|  |  |  |  |

## Sources de départ

Ces liens servent de points de départ à la revue. Merci de préciser les textes et la doctrine que vous retenez, ainsi que leur version applicable à la date de la revue.

- [Code civil, article 757 — droits du conjoint survivant](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087)
- [CGI, article 669 — évaluation de l’usufruit et de la nue-propriété](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006310173)
- [CGI, article 777 — tarifs des droits de mutation à titre gratuit](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000030061736)
- [CGI, article 779 — abattements](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000024189070)
- [CGI, article 790 G — dons familiaux de sommes d’argent](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000048838931)
- [BOFiP — rappel fiscal et donations antérieures](https://bofip.impots.gouv.fr/)
- [Impots.gouv.fr — calcul et paiement des droits de succession](https://www.impots.gouv.fr/particulier/questions/comment-dois-je-calculer-les-droits-de-succession)

## Résultat attendu de la revue

Une validation écrite (ou une liste de corrections) couvrant les cas S1–S6 et D1–D4, les questions ci-dessus, les hypothèses qui doivent être affichées à l’utilisateur, et toute situation où le simulateur doit refuser de produire un montant. Nous intégrerons les corrections validées puis soumettrons les cas chiffrés mis à jour à votre contrôle.

**Merci pour votre aide.** Cette revue porte sur le comportement décrit ici; elle ne constitue pas une demande de prise en charge d’un dossier individuel.
