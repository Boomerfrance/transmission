# Revue professionnelle du simulateur fiscal

État du code au 24 décembre 2026. Document préparatoire pour un notaire ou un fiscaliste français; il ne vaut pas validation juridique.

## Périmètre actuellement simulé

- Une masse successorale saisie par l’utilisateur, répartie de façon simplifiée entre conjoint marié, enfants et autres bénéficiaires.
- Option du conjoint marié avec enfants communs : quart en pleine propriété ou usufruit. En présence d’enfants non communs, le code force le scénario du quart en pleine propriété.
- Barèmes progressifs, abattements usuels, donations directes par catégorie et valorisation de nue-propriété/usufruit selon l’âge.
- Les historiques de donations en succession et donation sont recueillis par bénéficiaire. Le rappel fiscal est calculé à partir de la date de référence; le dossier PDF permet de choisir des petits-enfants, frères/sœurs, neveux/nièces et autres personnes, mais leurs parts sont hypothétiques et leur qualité civile d’héritier n’est pas établie.
- Pour une sœur ou un frère sans descendant ni conjoint, le calcul est bloqué si l’utilisateur n’a pas confirmé l’éligibilité à l’exonération.
- Le partenaire PACS est présenté séparément, mais le legs/testament qui lui donnerait des droits n’est pas calculé.

## Cas reproductibles à valider

| Cas | Entrée | Résultat actuel à comparer |
| --- | --- | --- |
| Ligne directe, abattement couvre la part | Succession nette 200 000 €, 2 enfants, sans conjoint | 100 000 € par enfant, assiette taxable nulle, droits calculés à 0 € |
| Ligne directe, part taxable | Succession nette 200 000 €, 1 enfant, sans conjoint | Assiette 100 000 €, droits calculés à 18 194 € après arrondi |
| Conjoint marié, enfant commun, pleine propriété | 1 000 000 €, 1 enfant, option pleine propriété | Conjoint 250 000 €, enfant 750 000 € avant abattement |
| Conjoint marié, enfant commun, usufruit | 1 000 000 €, 1 enfant, âge du conjoint 65 ans | Barème d’âge utilisé : usufruit 40 %, nue-propriété 60 %; contrôler le traitement civil et fiscal de l’option |
| Famille recomposée | 1 000 000 €, conjoint marié, au moins un enfant non commun | Code impose le quart en pleine propriété au conjoint et répartit 75 % aux enfants; vérifier l’exactitude selon le statut patrimonial et la situation réelle |
| Petit-enfant et donation | Donation de 31 865 € au petit-enfant | Le simulateur applique l’abattement de droit commun de donation; vérifier séparément tout cumul avec le don familial de somme d’argent, soumis à ses propres conditions |
| PDF, bénéficiaires autres que les enfants | 300 000 €, sans conjoint ni enfant, frère et neveu sélectionnés avec des historiques différents | Parts réparties à titre hypothétique; vérifier la visibilité des limites de parenté, de représentation et de dévolution civile |
| Exonération frère/sœur | Succession sans conjoint ni descendant, sœur sélectionnée, conditions non confirmées | Aucun montant chiffré tant que l’éligibilité n’est pas déclarée; vérifier les conditions et le message d’abstention |
| Aucun bénéficiaire pris en charge | Succession avec montant positif, aucun conjoint, enfant ou autre bénéficiaire simulé | Aucun montant estimé; vérifier la demande d’informations complémentaires |

## Décisions à obtenir du professionnel

1. Confirmer le champ et les exceptions de l’article 757 du Code civil pour les branches avec descendants communs ou non communs, notamment les droits en usufruit et les biens concernés.
2. Confirmer si la valeur taxable des droits démembrés dans le scénario de succession doit être traitée comme dans le code actuel; distinguer cette règle de l’évaluation de l’article 669 du CGI utilisée pour les mutations pertinentes.
3. Vérifier les abattements par catégorie, leur renouvellement sur quinze ans, les donations antérieures, la représentation et le partage des abattements entre représentants.
4. Vérifier les règles conditionnelles de dons familiaux de sommes d’argent, notamment l’âge du donateur et du bénéficiaire, et éviter de les confondre avec l’abattement ordinaire de donation en faveur d’un petit-enfant.
5. Valider les catégories tarifaires des frères/sœurs, neveux/nièces et autres bénéficiaires, ainsi que les exonérations particulières et l’abattement handicap.
6. Définir les informations minimales à demander sur régime matrimonial, origine des biens, parents survivants, testament, donations antérieures, assurance-vie, dettes, démembrement et actifs professionnels.
7. Valider l’arrondi, l’assiette nette imposable et les termes affichés (« droits estimés », « part taxable », « usufruit ») dans l’interface et le PDF.

## Sources officielles de départ

- [Calcul des droits de succession — impots.gouv.fr](https://www.impots.gouv.fr/particulier/questions/comment-dois-je-calculer-les-droits-de-succession)
- [Article 757 — Code civil, Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087)
- [Article 669 — CGI, Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006310173)
- [Article 777 — CGI, Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000030061736)
- [Article 779 — CGI, Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000024189070)
- [BOFiP — abattements et cas de représentation](https://bofip.impots.gouv.fr/export/pdf/344603)

La revue externe reste à obtenir avant de présenter l’outil comme fiable pour des situations complexes. Le code indique ses simplifications à l’écran et dans le dossier PDF.
