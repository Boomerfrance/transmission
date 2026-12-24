# Réponses à la revue professionnelle du simulateur fiscal

Date : 24 décembre 2026. Réponses préparatoires, à faire valider par un notaire ou un fiscaliste. Elles ne valent pas validation juridique.

## 1. Article 757 du Code civil (conjoint survivant)

- Si tous les enfants sont issus des deux époux, le conjoint choisit entre l'usufruit de la totalité des biens existants et la propriété du quart.
- Si au moins un enfant n'est pas issu des deux époux, le conjoint n'a que le quart en pleine propriété. Le code du simulateur est donc cohérent avec la loi.
- Limites à signaler : le texte vise les biens existants au décès. Le simulateur ne gère pas la donation entre époux (« donation au dernier vivant »), qui peut élargir les options, ni le testament, le régime matrimonial ou les biens de famille. En l'absence de descendants, les droits du conjoint dépendent notamment des ascendants survivants; le produit doit donc afficher une limite explicite au lieu d'estimer un partage forfaitaire.
- Source : [Article 757, Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006431087)

## 2. Droits démembrés et article 669 du CGI

- Le barème par âge de l'article 669 sert à valoriser usufruit et nue-propriété. Pour un usufruitier de 61 à 70 ans, il retient 40 % d'usufruit et 60 % de nue-propriété, ce qui correspond au cas à 65 ans du simulateur.
- Le conjoint marié est exonéré de droits de succession. Dans le cas où il reçoit l'usufruit légal et les enfants la nue-propriété, les droits des enfants se calculent sur la valeur fiscale de la nue-propriété; le simulateur doit afficher cette assiette et ses limites.
- L’article 669 donne bien le barème fiscal de valorisation de l’usufruit et de la nue-propriété transmis par succession. L’option légale du conjoint et la part attribuée à chaque héritier doivent toutefois être déterminées d’abord en droit civil.
- Source : [Article 669, CGI](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006310173)
- Doctrine utile : [BOFiP, évaluation des biens transmis par succession](https://bofip.impots.gouv.fr/export/pdf/3852)

## 3. Abattements, rappel fiscal et représentation

Montants en vigueur (impots.gouv.fr et service-public.fr) :

| Bénéficiaire | Abattement |
| --- | --- |
| Enfant ou ascendant (ligne directe) | 100 000 € |
| Petit-enfant | 31 865 € |
| Arrière-petit-enfant | 5 310 € |
| Frère ou sœur | 15 932 € |
| Neveu ou nièce | 7 967 € |
| Conjoint ou partenaire de PACS (donation) | 80 724 € |

- Les abattements de donation s'apprécient par couple donateur-donataire et peuvent se reconstituer au terme du délai fiscal de 15 ans, sous réserve du rappel des donations antérieures applicable à chaque transmission.
- Les donations antérieures de moins de 15 ans doivent être rappelées pour liquider les droits : elles peuvent consommer les abattements et tranches progressives disponibles. Cela ne signifie pas que le bien donné est civilement réintégré à l'actif de la succession. Les donations plus anciennes sont en principe hors rappel fiscal, sous réserve des exceptions applicables.
- En cas de représentation, l'abattement réservé à la branche représentée est partagé entre représentants selon les règles de dévolution; le simulateur ne modélise pas ce cas.
- Sources : [impots.gouv.fr](https://www.impots.gouv.fr/particulier/calcul-et-paiement-des-droits), [service-public.fr — donations](https://www.service-public.gouv.fr/particuliers/vosdroits/F14205), [CGI, article 779](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000024189070), [CGI, article 790 B](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000026292596), [rappel fiscal](https://www.service-public.gouv.fr/particuliers/vosdroits/F32272)

## 4. Don familial de somme d'argent

Exonération jusqu'à 31 865 €, renouvelable tous les 15 ans, sous conditions :

- Le donateur a moins de 80 ans au jour du don.
- Le bénéficiaire est majeur (ou émancipé).
- Le bénéficiaire est enfant, petit-enfant ou arrière-petit-enfant, ou neveu/nièce si le donateur n'a pas de descendants, ou petit-neveu/petite-nièce par représentation.
- Le don est en pleine propriété (virement, chèque, espèces, etc.).

Ce don est distinct de l'abattement ordinaire de 31 865 € applicable aux donations à un petit-enfant. L'article 790 G prévoit expressément le cumul du don familial avec les abattements des articles 779, 790 B et 790 D, sous réserve du respect de toutes les conditions. Le simulateur les présente désormais séparément pour les descendants directs, demande la confirmation des conditions d'âge et de pleine propriété, et prend en compte l'utilisation antérieure déclarée de l'exonération 790 G. Il suppose un donateur et une utilisation antérieure identique pour tous les donataires; les situations différentes doivent être simulées séparément. Le don doit être déclaré ou enregistré par le donataire dans le mois, sous réserve des formalités applicables.

Sources : [CGI, article 790 G](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000048838931), [impots.gouv.fr](https://www.impots.gouv.fr/particulier/dons-exoneres), [service-public.fr](https://www.service-public.gouv.fr/particuliers/vosdroits/F36656)

## 5. Catégories tarifaires et exonérations

- Frère ou sœur : abattement de 15 932 €, puis barème spécifique à 35 % et 45 %. L'exonération totale exige cumulativement que le frère ou la sœur soit célibataire, veuf, divorcé ou séparé de corps au décès, âgé de plus de 50 ans ou atteint d'une infirmité le mettant dans l'impossibilité de subvenir à ses besoins, et domicilié constamment avec le défunt pendant les cinq années précédant le décès.
- Neveu ou nièce : abattement de 7 967 €, puis 55 %.
- Au-delà du 4e degré et non-parents : 60 %.
- L'abattement handicap (159 325 €) se cumule avec les autres abattements.
- Ces taux sont à confirmer dans les articles 777 et 779 du CGI.

Sources : [article 777](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000030061736), [article 779](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000024189070), [article 796-0 ter](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006305481)

## 6. Informations minimales à collecter

1. Situation familiale : marié, pacsé ou concubin ; enfants communs ou non ; parents survivants ; frères et sœurs.
2. Régime matrimonial et donation entre époux.
3. Origine des biens (propres ou communs) et valeur de chacun.
4. Testament ou legs, notamment au profit d'un partenaire de PACS.
5. Donations antérieures, avec date et bénéficiaire (rappel sur 15 ans).
6. Assurance-vie : bénéficiaires, dates et montants des primes, âge de l'assuré à chaque versement, et date de souscription si nécessaire (régimes fiscaux distincts; la date d'ouverture seule ne suffit pas).
7. Dettes et frais déductibles.
8. Démembrement existant (âge de l'usufruitier).
9. Actifs professionnels (pactes Dutreil et autres régimes).
10. Résidence principale : l'abattement fiscal de 20 % vise, sous conditions, l'immeuble qui est à la fois la résidence principale du défunt et, au décès, celle du conjoint survivant, du partenaire de PACS, d'un enfant mineur ou majeur protégé, ou d'un enfant majeur répondant à la condition d'incapacité prévue par la loi. Il ne concerne pas tout enfant adulte occupant.
11. En l'absence de descendants : présence et rang des ascendants survivants, frères/sœurs, donations ou legs et régime matrimonial. Ne pas utiliser un partage forfaitaire conjoint/autres comme estimation légale sans ces informations.

Sources complémentaires : [assurance-vie — impots.gouv.fr](https://www.impots.gouv.fr/particulier/questions/je-suis-beneficiaire-dune-assurance-vie-comment-sont-imposees), [CGI, article 764 bis](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006305387)

## 7. Arrondi, assiette et vocabulaire

- Vérification du cas à 1 enfant : assiette de 100 000 € après abattement. Barème : 5 % jusqu'à 8 072 €, 10 % jusqu'à 12 109 €, 15 % jusqu'à 15 932 €, 20 % au-delà. Le calcul donne 18 194,35 €, soit 18 194 € après arrondi, ce qui confirme le résultat du simulateur.
- Arrondi : le calcul applique le barème à toutes les tranches puis arrondit le total des droits à l'euro le plus proche. L'article 675 du CGI prévoit l'arrondi des impositions au franc/euro le plus proche, avec les fractions de 0,50 arrondies à l'unité supérieure. Faire confirmer par le professionnel le traitement des cas limites et des autres valeurs arrondies en amont.
- Termes affichés :
  - « Droits estimés » est acceptable, avec la mention que le calcul est indicatif.
  - « Part taxable » doit désigner la part après abattement.
  - « Usufruit » doit être accompagné de la valeur économique retenue et de la mention que le conjoint est exonéré.
- Le PDF doit rappeler que l'outil est simplifié et ne remplace pas un conseil notarial.

## Cas reproductibles : contrôle rapide

| Cas | Verdict |
| --- | --- |
| 200 000 €, 2 enfants | 100 000 € chacun, assiette nulle, 0 € de droits : cohérent |
| 200 000 €, 1 enfant | Assiette de 100 000 €, 18 194 € : cohérent avec le barème |
| 1 000 000 €, enfant commun, pleine propriété | Conjoint 250 000 €, enfant 750 000 € : cohérent |
| Usufruit, 65 ans | 40 % / 60 % : cohérent avec l'article 669 ; traitement civil et fiscal à faire confirmer |
| Famille recomposée | Quart en pleine propriété imposé : cohérent avec l'article 757 ; le testament et la donation entre époux ne sont pas pris en compte |
| Conjoint sans descendant, avec parent(s) survivant(s) | Hors périmètre : ne pas afficher de droits calculés sans connaître les règles civiles de dévolution |
| Donation à un petit-enfant, 31 865 € | Abattement ordinaire correct ; le don familial est un dispositif séparé |
