# Sondages présidentielle 2027

**Le site : [rgal-dev.github.io/sondages-2027](https://rgal-dev.github.io/sondages-2027/)**

Les intentions de vote au premier tour de la présidentielle de 2027, institut par institut, chacune avec sa marge d'erreur. Le site ne calcule pas de moyenne et ne fait pas de pronostic : il montre ce que chaque sondage permet d'affirmer, et ce qu'il ne permet pas.

Ce document explique les mathématiques qui se trouvent derrière : pourquoi le score d'un sondage est une variable aléatoire, d'où vient la marge d'erreur, comment comparer deux scores sans se tromper, et ce que l'on peut encore tirer de ces données. Chaque notion est d'abord dite avec des mots et une image, puis écrite en formule, puis appliquée à un exemple.

[![Premier onglet du site : pour cinq candidats, le dernier score publié par chacun des sept instituts, avec un trait épais et un trait fin de part et d'autre.](illustrations/site.png)](https://rgal-dev.github.io/sondages-2027/)

*Le premier onglet du site, le 25 décembre 2026 : le dernier sondage de chaque institut. Chaque point est un score publié ; les deux traits disent jusqu'où le hasard a pu le déplacer.*

## Sommaire

1. [Ce que ces données permettent](#1-ce-que-ces-données-permettent)
2. [Le score d'un sondage est une variable aléatoire](#2-le-score-dun-sondage-est-une-variable-aléatoire)
3. [La marge d'erreur](#3-la-marge-derreur)
4. [Comparer deux scores](#4-comparer-deux-scores)
5. [Ce que la marge ne mesure pas](#5-ce-que-la-marge-ne-mesure-pas)
6. [Un exemple réel, décembre 2026](#6-un-exemple-réel-décembre-2026)
7. [Aller plus loin avec ces données](#7-aller-plus-loin-avec-ces-données)
8. [Refaire les calculs](#8-refaire-les-calculs)
9. [Glossaire](#9-glossaire)
10. [Références](#10-références)
11. [Dans ce dépôt](#11-dans-ce-dépôt)

## 1. Ce que ces données permettent

Pour chaque sondage électoral publié, l'institut dépose une notice à la Commission des sondages. Le fichier utilisé par le site est compilé à partir de ces notices : au 25 décembre 2026, il compte 693 lignes, issues de 47 sondages depuis le 25 août 2026. Une ligne est le score d'un candidat au premier tour, ou un duel de second tour, avec l'institut, les dates de l'enquête et le nombre de personnes interrogées. Ensemble, les lignes d'un sondage donnent la liste des candidats proposés.

Lu seul, un score dit peu de chose. Mis côte à côte, ces scores permettent de poser de vraies questions de statistique :

| Question | Notion mathématique | Onglet du site |
|---|---|---|
| Quelle confiance accorder à un score ? | intervalle de confiance | Où en est-on ? |
| Deux candidats sont-ils vraiment dans cet ordre ? | écart entre deux proportions liées, classement | Où en est-on ? |
| Un candidat progresse-t-il vraiment ? | écart entre deux proportions indépendantes | Évolution, Qui bouge vraiment ? |
| Deux instituts disent-ils la même chose ? | biais et variance, effet d'institut | Où en est-on ? |
| Combien de « mouvements » ne sont que du bruit ? | comparaisons multiples | Qui bouge vraiment ? |
| La liste des candidats proposés change-t-elle les scores ? | comparabilité des mesures | Évolution, Méthode |

Ces données ont trois qualités rares pour apprendre : elles sont réelles, publiques et régulièrement mises à jour. Et les calculs tiennent en quelques lignes.

> Sauf mention contraire, les exemples et les figures de ce document reposent sur des candidats fictifs (A, B, C…) et sur des données simulées : c'est écrit dans chaque image. Les vrais sondages n'apparaissent que là où c'est indiqué : les deux captures du site, un exemple de la partie 5 et toute la partie 6.

## 2. Le score d'un sondage est une variable aléatoire

### Population, échantillon, estimation

Environ 50 millions de personnes sont inscrites sur les listes électorales. Un sondage en interroge le plus souvent entre 900 et 2 100. Quatre mots suffisent pour décrire la situation :

- la **population** : tous les électeurs ;
- le **paramètre** $`p`$ : la part des électeurs qui voteraient pour le candidat A. C'est la valeur réelle, et personne ne la connaît ;
- l'**échantillon** : les $`n`$ personnes interrogées ;
- l'**estimation** $`\hat p`$ : la part de l'échantillon qui choisit A. C'est le score publié.

Refait le même jour auprès d'autres personnes, le sondage aurait donné un autre score. Le score dépend du hasard du tirage : c'est ce que l'on appelle une **variable aléatoire**.

![Une population de 500 points, dont 30 % en bleu, et trois échantillons de 100 points qui comptent 33, 26 et 31 points bleus.](illustrations/echantillons.png)

*Trois échantillons de 100 personnes tirés dans la même population : 33 %, 26 % et 31 %, pour une valeur réelle de 30 %. Les vrais sondages interrogent dix à vingt fois plus de personnes, et leurs scores varient trois à quatre fois moins.*

### Le modèle

On tire $`n`$ personnes au hasard. À la personne numéro $`i`$, on associe $`X_i = 1`$ si elle choisit A, et $`X_i = 0`$ sinon. Chaque $`X_i`$ suit une **loi de Bernoulli** de paramètre $`p`$ : elle vaut 1 avec la probabilité $`p`$. Le score est leur moyenne :

```math
\hat p = \frac{X_1 + X_2 + \dots + X_n}{n}
```

Le nombre de voix pour A dans l'échantillon, $`n\hat p`$, suit une **loi binomiale** $`\mathcal B(n, p)`$. Deux propriétés en découlent :

```math
\mathbb{E}(\hat p) = p
\qquad\qquad
\operatorname{Var}(\hat p) = \frac{p\,(1-p)}{n}
```

- La première dit que le sondage vise juste en moyenne : il est **sans biais**.
- La seconde mesure de combien il s'écarte d'ordinaire de la cible. Sa racine carrée est l'**écart-type** du score, $`\sqrt{p(1-p)/n}`$.

Exemple : avec $`p = 0{,}30`$ et $`n = 1\,000`$, l'écart-type vaut $`\sqrt{0{,}30 \times 0{,}70 \div 1\,000} = 0{,}0145`$, soit 1,45 point.

Deux remarques complètent le modèle.

**La taille de la population ne compte pas.** Pour goûter une soupe, une cuillère suffit si la soupe est bien mélangée, que la casserole soit petite ou grande. Le calcul exact, celui d'un tirage sans remise, multiplie la variance par $`(N-n)/(N-1)`$, où $`N`$ est la taille de la population : pour 1 000 personnes parmi 50 millions, ce facteur vaut 0,99998. On l'oublie.

**Les scores des candidats sont liés.** Les réponses se répartissent entre tous les candidats : c'est une **loi multinomiale**. Une voix pour A n'est pas une voix pour B. Quand le hasard tire le score de l'un vers le haut, il tire celui des autres vers le bas :

```math
\operatorname{Cov}(\hat p_A, \hat p_B) = -\,\frac{p_A\,p_B}{n}
```

Ce signe moins servira dans la partie 4.

### La loi des grands nombres

Plus on interroge de personnes, plus le score se rapproche de la valeur réelle :

```math
\hat p \;\longrightarrow\; p \qquad \text{quand } n \to \infty
```

![Huit courbes très agitées au début, qui se resserrent autour de 30 % à mesure que le nombre de personnes interrogées passe de 0 à 2 000.](illustrations/entonnoir.png)

*Huit sondages simulés, suivis réponse après réponse. Après 50 réponses, le sondage en bleu donne 40 % ; après 500, 28,4 % ; après 2 000, 30,0 %.*

La figure montre aussi à quelle vitesse : l'écart-type diminue comme $`1/\sqrt n`$. **Pour diviser l'incertitude par deux, il faut interroger quatre fois plus de personnes.** De 500 à 2 000 personnes, la zone claire passe de ± 4,0 à ± 2,0 points.

### Le théorème central limite

La loi des grands nombres dit que le score s'approche de la valeur réelle. Le théorème central limite dit comment il se répartit autour d'elle : selon une courbe en cloche, la **loi normale**. Quand $`n`$ est grand, l'écart entre le score et la valeur réelle, compté en écarts-types, suit à peu près la loi normale $`\mathcal N(0, 1)`$ :

```math
\frac{\hat p - p}{\sqrt{p\,(1-p)/n}} \;\approx\; \mathcal N(0, 1)
```

![Histogramme en forme de cloche, centré sur 30 %, de mille scores simulés ; la courbe de la loi normale s'y superpose.](illustrations/repartition.png)

*Mille sondages simulés de 1 000 personnes. 949 tombent à moins de 2,8 points de la valeur réelle, et 498 à moins de 1 point.*

Or on sait tout de la loi normale. En particulier, pour une variable $`Z`$ qui la suit :

```math
\begin{gathered}
P\big(|Z| \le 1{,}96\big) = 0{,}95 \\
P\big(|Z| \le 0{,}6745\big) = 0{,}50
\end{gathered}
```

Autrement dit : 19 fois sur 20, le score tombe à moins de 1,96 écart-type de la valeur réelle ; une fois sur deux, à moins de 0,67 écart-type.

## 3. La marge d'erreur

### Du théorème à la fourchette

Le théorème dit : 19 fois sur 20, le score est à moins de 1,96 écart-type de la valeur réelle. La distance est la même dans les deux sens, donc la phrase se retourne : 19 fois sur 20, **la valeur réelle est à moins de 1,96 écart-type du score**. Cette distance est la **marge d'erreur** :

```math
m = 1{,}96 \times \sqrt{\frac{\hat p\,(1-\hat p)}{n}}
```

L'intervalle qui va de $`\hat p - m`$ à $`\hat p + m`$ est l'**intervalle de confiance à 95 %**. Dans la formule, la valeur réelle $`p`$, inconnue, est remplacée par le score $`\hat p`$ : pour un grand échantillon, la marge en est à peine changée.

Exemple : un score de 30 % mesuré sur 1 000 personnes a une marge de $`1{,}96 \times 1{,}45 = 2{,}8`$ points. La fourchette va de 27,2 à 32,8 %.

### « 19 fois sur 20 », « une fois sur deux »

Le site trace deux fourchettes autour de chaque score :

- le **trait fin** est la marge d'erreur : il contient la valeur réelle 19 fois sur 20 ;
- le **trait épais** se calcule de la même façon, avec 0,6745 à la place de 1,96 : il contient la valeur réelle une fois sur deux, comme à pile ou face. Il est environ trois fois plus court, puisque $`0{,}6745 \div 1{,}96 = 0{,}34`$.

![Vingt sondages simulés, chacun avec son trait fin à gauche et son trait épais à droite ; une ligne verticale marque la valeur réelle, 30 %.](illustrations/fourchettes.png)

*Vingt sondages simulés de la même population. Un seul trait fin passe à côté de la valeur réelle, celui du sondage n° 11 ; dix traits épais sur vingt passent à côté. Ce tirage a été retenu parce qu'il tombe juste sur les fréquences attendues : d'un tirage à l'autre, entre 17 et 20 traits fins contiennent le plus souvent la valeur réelle, et entre 6 et 14 traits épais.*

Le sens de « 19 fois sur 20 » demande un peu d'attention. La valeur réelle ne bouge pas : c'est le sondage qui change d'un tirage à l'autre, et sa fourchette avec lui. La phrase décrit donc la méthode, pas un sondage en particulier. Devant un sondage donné, personne ne sait s'il fait partie des dix-neuf dont la fourchette contient la valeur réelle, ou s'il est le vingtième.

À retenir : le trait fin est presque sûr, mais large. Le trait épais est plus précis, mais une fois sur deux la valeur réelle est ailleurs.

### De quoi dépend la marge

De deux choses seulement : le nombre de personnes interrogées et le score lui-même.

| Personnes interrogées | Score de 5 % | 10 % | 20 % | 30 % | 50 % |
|---:|:---:|:---:|:---:|:---:|:---:|
| 500 | ± 1,9 | ± 2,6 | ± 3,5 | ± 4,0 | ± 4,4 |
| 1 000 | ± 1,4 | ± 1,9 | ± 2,5 | ± 2,8 | ± 3,1 |
| 2 000 | ± 1,0 | ± 1,3 | ± 1,8 | ± 2,0 | ± 2,2 |
| 4 000 | ± 0,7 | ± 0,9 | ± 1,2 | ± 1,4 | ± 1,5 |
| 10 000 | ± 0,4 | ± 0,6 | ± 0,8 | ± 0,9 | ± 1,0 |

*Marge d'erreur à 95 %, en points.*

- **En descendant une colonne**, on retrouve la règle du $`1/\sqrt n`$ : de 1 000 à 4 000 personnes, la marge est divisée par deux.
- **En suivant une ligne**, la marge grandit avec le score, jusqu'à 50 %. Mais c'est l'inverse si on la rapporte au score. Sur 1 000 personnes, ± 2,8 points pour un candidat à 30 %, c'est moins d'un dixième de son score ; ± 1,4 point pour un candidat à 5 %, c'est plus du quart.

### Le calcul du site

Les scores sont des pourcentages des personnes qui expriment un choix, alors que le fichier ne donne que le nombre d'inscrits interrogés. Le site estime donc $`n`$ à 68 % de ce nombre, une valeur proche de la médiane relevée dans les notices, où cette part va de 58 à 78 %.

```math
m = 1{,}96 \times \sqrt{\frac{p \times (100 - p)}{0{,}68 \times \text{inscrits}}}
```

C'est la même formule, où « inscrits » est le nombre d'inscrits interrogés et $`p`$ le score en % : la marge $`m`$ se lit alors directement en points. L'approximation des 68 % modifie la marge d'environ 0,3 point au plus. Un score nul donnerait une marge nulle, ce qui n'a pas de sens : le calcul prend $`p`$ au moins égal à 0,5 %.

## 4. Comparer deux scores

Un score seul intéresse peu. On veut savoir qui est devant, qui progresse, quel institut s'écarte des autres. Toute comparaison est un **écart entre deux scores**, et cet écart a sa propre marge. Ce n'est ni la marge de l'un, ni celle de l'autre, ni leur somme.

![Trois comparaisons : à gauche, deux scores et leurs fourchettes ; à droite, leur écart et sa marge, de part et d'autre de zéro.](illustrations/ecarts.png)

*Trois comparaisons fictives. À gauche, les deux scores et leurs fourchettes ; à droite, leur écart et sa marge. Dans les trois cas les fourchettes se chevauchent, et pourtant les conclusions diffèrent.*

### Deux sondages différents

Un même candidat est mesuré par deux sondages : à deux dates, ou par deux instituts. Les deux échantillons sont indépendants, donc les variances s'ajoutent :

```math
\operatorname{Var}(\hat p_2 - \hat p_1) = \operatorname{Var}(\hat p_1) + \operatorname{Var}(\hat p_2)
```

La marge de l'écart s'en déduit :

```math
m_{\text{écart}} = \sqrt{m_1^2 + m_2^2}
```

Pour deux sondages de même taille, la marge de l'écart vaut environ 1,4 fois la marge d'un score : c'est $`\sqrt 2`$.

- **A passe de 30 à 32 %**, dans deux sondages de 1 000 personnes. Les marges sont de 2,8 et 2,9 points ; celle de l'écart, de $`\sqrt{2{,}84^2 + 2{,}89^2} = 4{,}1`$ points. Une hausse de 2 points peut venir du seul hasard.
- **A passe de 30 à 35 %.** Les fourchettes, de 27,2 à 32,8 % et de 32,0 à 38,0 %, se chevauchent encore. Pourtant l'écart de 5 points dépasse sa marge de 4,1 points.

Ce second cas est un piège classique. Deux fourchettes ne se séparent que lorsque l'écart dépasse $`m_1 + m_2`$, ici 5,8 points, alors que l'écart sort de sa marge dès $`\sqrt{m_1^2 + m_2^2}`$, ici 4,1 points. Entre les deux, regarder seulement si les fourchettes se chevauchent fait conclure à tort qu'il ne s'est rien passé.

### Deux candidats dans un même sondage

Ici, les deux scores viennent des mêmes personnes, et ils sont liés : c'est le signe moins de la partie 2. La variance d'un écart est la somme des deux variances, moins deux fois la covariance. Comme la covariance est négative, elle s'ajoute :

```math
\operatorname{Var}(\hat p_A - \hat p_B) = \frac{p_A + p_B - (p_A - p_B)^2}{n}
```

La marge de l'écart en est élargie :

```math
m_{\text{écart}} = 1{,}96 \times \sqrt{\frac{p_A + p_B - (p_A - p_B)^2}{n}}
```

- **A à 30 %, B à 26 %**, dans un sondage de 1 000 personnes. La marge de l'écart est de 4,6 points : avec 4 points d'avance, ce sondage ne permet pas d'affirmer que A devance B. Entre deux sondages distincts, le même écart n'aurait qu'une marge de 3,9 points.
- **Un duel de second tour.** Les deux scores font 100 % à eux deux, et la formule se simplifie : la marge de l'écart vaut exactement le double de la marge d'un score. À 52 % contre 48 % sur 1 000 personnes, chaque score a une marge de 3,1 points et l'écart de 4 points une marge de 6,2 points : le sondage ne départage pas les deux finalistes.

### Du score à la place

Un sondage classe les candidats, mais ce classement hérite de l'incertitude des scores. Pour la mesurer, le site **refait le sondage 4 000 fois par simulation** : à chaque fois, il tire de nouveaux scores autour des scores publiés, en respectant le lien entre candidats, puis il classe les candidats. Pour chacun, il retient les places occupées 19 fois sur 20. C'est une **méthode de Monte-Carlo**.

![Six candidats fictifs : à gauche leurs scores et leurs fourchettes, à droite les places que chacun peut occuper.](illustrations/places.png)

*Un sondage fictif de 1 000 personnes. A reste 1er et F reste 6e. Mais B, 2e du sondage publié, peut aussi être 3e ou 4e : le classement publié n'est qu'un des classements compatibles avec ce sondage.*

### Beaucoup de comparaisons à la fois

Une marge à 95 % laisse passer, par construction, **une fausse alerte sur vingt**. Celui qui examine 40 écarts doit donc s'attendre à en voir 2 dépasser leur marge alors que rien n'a bougé.

![Quarante points rangés selon l'écart mesuré : 38 sont dans la marge, 2 sont au-delà, un de chaque côté.](illustrations/fausses-alertes.png)

*Quarante scores mesurés deux fois, sans aucun changement réel entre les deux mesures. Deux écarts sortent pourtant de leur marge.*

Si les comparaisons sont indépendantes, la probabilité de voir au moins une fausse alerte parmi $`k`$ comparaisons est

```math
1 - 0{,}95^{\,k}
```

soit 40 % pour 10 comparaisons et 87 % pour 40. Deux précautions suffisent le plus souvent :

- **compter** : comparer le nombre d'écarts au-delà de la marge à celui que le hasard produirait seul, un sur vingt ;
- **recouper** : un mouvement vu par un seul institut reste fragile, un mouvement vu par plusieurs est solide.

### En résumé

| Ce que l'on compare | Marge de l'écart | À savoir |
|---|---|---|
| Un candidat, deux sondages d'un même institut | $`\sqrt{m_1^2 + m_2^2}`$ | environ 1,4 fois la marge d'un score |
| Un candidat, deux instituts | $`\sqrt{m_1^2 + m_2^2}`$ | l'écart peut aussi venir de la méthode, de la liste ou de la date |
| Deux candidats, un même sondage | $`1{,}96 \times \sqrt{\big(p_A + p_B - (p_A - p_B)^2\big)/n}`$ | plus large : les deux scores sont liés |
| Les deux finalistes d'un duel | $`2\,m`$ | cas particulier du précédent |
| Beaucoup d'écarts à la fois | la même pour chacun | une fausse alerte sur vingt |

## 5. Ce que la marge ne mesure pas

La marge d'erreur ne compte que le hasard du tirage. Elle suppose un échantillon tiré au hasard et des réponses fidèles. Tout ce qui déplace les scores toujours dans le même sens lui échappe : c'est ce que l'on appelle un **biais**.

```mermaid
flowchart TD
    A["Tous les électeurs"] -->|"qui est interrogé ?"| B["Échantillon"]
    B -->|"qui répond, et quoi ?"| C["Réponses"]
    C -->|"redressement"| D["Score calculé"]
    D -->|"arrondi"| E["Score publié"]
```

| Étape | Ce qui peut déplacer le score | Compté dans la marge |
|---|---|:---:|
| Qui est interrogé ? | le hasard du tirage | oui |
| | la méthode des quotas, le recrutement des personnes interrogées | non |
| Qui répond, et quoi ? | la liste de candidats proposée, la formulation, les personnes qui n'expriment pas de choix | non |
| Redressement | les corrections que l'institut applique à l'échantillon | non |
| Arrondi | le plus souvent au point ou au demi-point | non |
| Du sondage au vote | le temps : une intention n'est pas un vote | non |

### Quotas et redressement

La formule de la marge vaut, au sens strict, pour un échantillon tiré au hasard. Or il y a plusieurs façons de constituer un échantillon :

| Méthode | Principe | Marge d'erreur |
|---|---|---|
| Tirage au hasard simple | chaque électeur a la même chance d'être interrogé | celle de la partie 3 |
| Tirage au hasard stratifié | la population est découpée en groupes (régions, tranches d'âge…) et l'on tire au hasard dans chacun | un peu plus petite, si les groupes votent différemment |
| Quotas | on recrute des personnes jusqu'à retrouver les proportions de la population pour quelques critères (sexe, âge, profession, région…) | pas de calcul sans hypothèse supplémentaire |

Les instituts emploient la **méthode des quotas**. L'usage est de considérer que la marge d'un tel sondage est proche de celle d'un tirage au hasard, et la loi du 19 juillet 1977 l'admet : elle demande d'indiquer les marges d'erreur « le cas échéant par référence à la méthode aléatoire ». La théorie de ces enquêtes repose sur des modèles (Deville, 1991) ; sur ce qu'elles valent en pratique, voir Ardilly (2023).

Une fois les réponses recueillies, l'institut les **redresse** : il donne plus de poids aux profils trop rares dans son échantillon, et moins aux profils trop nombreux. La notice du sondage indique les critères retenus.

Un échantillon plus grand ne corrige pas un biais. L'exemple le plus célèbre date de 1936 : le magazine américain *Literary Digest* recueille plus de deux millions de réponses et annonce la défaite de Roosevelt, qui est réélu avec 61 % des voix.

### Les effets d'institut

Chaque institut a sa façon de faire : recueil des réponses, quotas, redressement, formulation des questions. Il en résulte des écarts qui ne doivent rien au hasard et que l'on retrouve d'un sondage à l'autre : les **effets d'institut**.

![Trois courbes sur huit mois : deux se croisent autour de la valeur réelle, la troisième reste au-dessus.](illustrations/effet-maison.png)

*Trois instituts fictifs suivent le même candidat pendant huit mois. Les deux premiers se croisent sans cesse autour de la valeur réelle : c'est le hasard. Le troisième reste au-dessus : c'est sa méthode. La moyenne des trois instituts est elle-même trop haute, de 0,9 point.*

L'erreur d'un sondage se décompose en deux parts :

```math
\underbrace{\mathbb{E}\big[(\hat p - p)^2\big]}_{\text{erreur totale}}
= \underbrace{\operatorname{Var}(\hat p)}_{\text{hasard}}
+ \underbrace{\big(\mathbb{E}(\hat p) - p\big)^2}_{\text{biais}}
```

Interroger plus de personnes réduit la première part, pas la seconde. Faire la moyenne de plusieurs sondages aussi : le hasard s'efface, les biais restent, sauf s'ils se compensent, ce que rien ne garantit. **C'est pourquoi le site ne calcule aucune moyenne** et montre chaque institut séparément.

La mesure a été faite aux États-Unis, sur 4 221 sondages publiés avant des élections : l'erreur réellement constatée est environ deux fois plus grande que ne le laissent attendre les marges d'erreur annoncées (Shirani-Mehr et autres, 2018). Les marges sont donc des minimums.

### La liste des candidats proposés

Le score d'un candidat dépend de ses concurrents. Exemple réel, cité par le site : dans un [sondage Ifop de décembre 2026](https://www.commission-des-sondages.fr/files/notices/2026/decembre/10423-pres-iv-ifop-lci-10-decembre.pdf), auprès d'un même échantillon, Édouard Philippe obtient 7 % face à Attal, Retailleau et Lisnard, et 17 % en « candidat unique de la droite et du centre ». Dix points d'écart, soit plusieurs fois la marge d'erreur : ici, la question posée pèse bien plus que le hasard.

Comparer deux sondages qui ne proposent pas la même liste, c'est comparer les réponses à deux questions différentes. Par défaut, le site ne compare donc que les sondages qui proposent à la fois ces quatre candidats : 27 sondages sur 45 au 25 décembre 2026. Il appelle cette règle l'**hypothèse constante** ; dans l'onglet « Évolution », une case permet de la lever. En dehors de ces quatre noms, la liste varie encore d'un sondage à l'autre.

### L'arrondi, la date, l'intention

- **L'arrondi.** La plupart des scores sont publiés au point ou au demi-point. L'arrondi ajoute une erreur d'au plus 0,5 ou 0,25 point : c'est peu devant l'écart-type d'un score, de l'ordre de 1 à 1,5 point, mais ce n'est jamais nul.
- **La date.** Entre deux sondages, l'opinion elle-même peut changer. Dans « Où en est-on ? », le site ne rapproche que des sondages séparés de trois semaines au plus.
- **L'intention.** Un sondage mesure des intentions de vote un jour donné. La marge ne dit rien de l'écart entre ces intentions et le vote, des mois plus tard.

## 6. Un exemple réel, décembre 2026

Les calculs qui suivent portent sur les vrais sondages, tels que le site les affiche le 25 décembre 2026.

![Le même graphique que plus haut, un institut mis en avant : ses cinq scores sont écrits avec leur fourchette, et la plupart des autres points sont gris.](illustrations/site-institut.png)

*Le sondage le plus récent mis en avant : ses scores s'écrivent, et ceux des autres instituts passent en gris, sauf s'ils s'écartent des siens au-delà de la marge d'erreur.*

**Un score.** Toluna Harris Interactive, enquête terminée le 17 décembre, 2 059 inscrits interrogés : Marine Le Pen obtient 31 %.

```math
\begin{gathered}
n \approx 0{,}68 \times 2\,059 \approx 1\,400 \\[6pt]
m = 1{,}96 \times \sqrt{\frac{31 \times 69}{1\,400}} = 2{,}4 \text{ points}
\end{gathered}
```

Le trait fin va de 28,6 à 33,4 %, que le site écrit « 28,5 à 33,5 », au demi-point près comme la plupart des scores publiés. Le trait épais est trois fois plus court : $`0{,}34 \times 2{,}4 = 0{,}8`$ point, soit de 30,2 à 31,8 %.

**Deux candidats, un même sondage.** Dans ce sondage, Jean-Luc Mélenchon obtient 19 % et David Lisnard 17 %. Avec des scores écrits en proportions :

```math
m_{\text{écart}} = 1{,}96 \times \sqrt{\frac{0{,}19 + 0{,}17 - 0{,}02^2}{1\,400}}
```

Le calcul donne 0,031, soit 3,1 points : leur écart de 2 points est dans la marge. La simulation des places dit la même chose à sa façon, et le site écrit : « Mélenchon et Lisnard, 2e ou 3e place ».

**Deux instituts.** Deux jours plus tôt, YouGov, qui a interrogé 1 045 inscrits, donne 15 % à Jean-Luc Mélenchon, contre 19 % pour Toluna Harris Interactive. Les marges de ces deux scores sont de 2,63 et 2,05 points.

```math
m_{\text{écart}} = \sqrt{2{,}63^2 + 2{,}05^2} = 3{,}3 \text{ points}
```

L'écart de 4 points dépasse sa marge : le hasard du tirage l'explique mal. Le calcul ne dit ni d'où il vient (la méthode, la liste proposée), ni lequel des deux instituts est le plus proche de la valeur réelle.

**La taille de l'échantillon.** Ipsos BVA a interrogé 12 490 inscrits : la marge d'un score de 29,5 % y est de 1,0 point. OpinionWay en a interrogé 1 001 : la marge d'un score de 32 % y est de 3,5 points. Douze fois plus de personnes, une marge trois fois et demie plus petite : c'est la règle du $`1/\sqrt n`$, puisque $`\sqrt{12{,}5} \approx 3{,}5`$.

**Toutes les comparaisons entre instituts.** Sept instituts et cinq candidats donnent 105 écarts entre deux instituts. 23 dépassent leur marge. Le hasard seul en produirait environ 5, un sur vingt. Les instituts diffèrent donc plus que le hasard ne le permet : 21 jours séparent le sondage le plus ancien du plus récent, les listes proposées vont de 13 à 15 candidats, et les méthodes ne sont pas les mêmes.

**Les mouvements.** L'onglet « Qui bouge vraiment ? » compare le premier et le dernier sondage de chaque institut qui a au moins deux mois de recul : 36 évolutions, chez trois instituts. 15 dépassent leur marge, là où le hasard seul en produirait environ 2. Il y a donc de vrais mouvements dans ces données. Lesquels ? La règle de la partie 4 s'applique : ceux que plusieurs instituts voient ensemble.

## 7. Aller plus loin avec ces données

Le site s'en tient à des calculs que chacun peut refaire à la main. Le même fichier permet d'aller plus loin. Quelques pistes, de la plus simple à la plus ambitieuse :

1. **Les duels de second tour.** Le fichier les contient, le site ne les traite pas. La marge de l'écart y vaut le double de la marge d'un score (partie 4).
2. **Les petits scores.** Près de 0 %, la loi normale décrit mal le hasard, et la fourchette habituelle peut descendre sous zéro. L'**intervalle de Wilson** corrige ce défaut : pour 2 % mesurés sur 1 000 personnes, il va de 1,3 à 3,1 %, au lieu de 1,1 à 2,9 %.
3. **L'homogénéité des instituts.** Les instituts mesurent-ils la même chose, au hasard près ? Pour un candidat, un **test du χ²** sur les effectifs reconstitués (score × nombre de personnes) répond à la question. La partie 6 en donne une version rapide, en comptant les écarts hors marge.
4. **Les effets d'institut.** Écrire chaque score comme une tendance commune, plus un effet propre à l'institut, plus du hasard, puis estimer ces effets par un **modèle linéaire**. Il faut pour cela plusieurs sondages par institut sur la même période.
5. **Une tendance.** Lisser les scores dans le temps : moyenne mobile pondérée par la taille des échantillons, régression locale, ou **modèle à espace d'états**, qui estime ensemble la tendance et les effets d'institut (Jackman, 2005).
6. **Une moyenne, avec prudence.** Pour $`k`$ sondages comparables de même taille, la marge de la moyenne vaut $`m/\sqrt k`$. Ce gain ne porte que sur le hasard : les biais restent entiers (partie 5).
7. **Des probabilités plutôt que des fourchettes.** L'approche **bayésienne** décrit ce que l'on sait des scores réels par une loi de Dirichlet, puis répond directement à des questions comme « quelle est la probabilité que A devance B ? ». C'est une cousine de la simulation des places.
8. **Le redressement.** Pondérer les personnes interrogées augmente la variance. On en tient compte par une **taille effective** d'échantillon, $`n_{\text{eff}} = (\sum w_i)^2 / \sum w_i^2`$, où les $`w_i`$ sont les poids (Kish, 1965). Les notices ne publient pas ces poids : la marge du site est, là encore, un minimum.
9. **L'effet de la liste.** La plupart des sondages testent plusieurs listes de candidats, jusqu'à dix. Le fichier n'en garde qu'une par sondage, celle qui compte le plus de candidats suivis ; les autres figurent dans les notices, et permettraient de mesurer ce que chaque candidature déplace.

## 8. Refaire les calculs

L'essentiel du calcul du site tient en trois fonctions. Les voici en Python, sans aucune bibliothèque à installer ; `sondages.csv` est la copie des données rangée dans ce dépôt.

```python
import csv
import math

PART_EXPRIMES = 0.68    # part des inscrits interrogés qui expriment un choix (proche de la médiane des notices)


def marge(score, inscrits, z=1.96):
    """Marge d'erreur, en points, d'un score en %. Avec z = 0.6745 : la fourchette « une fois sur deux »."""
    p = max(score, 0.5)
    return z * math.sqrt(p * (100 - p) / (PART_EXPRIMES * inscrits))


def marge_deux_sondages(marge_1, marge_2):
    """Marge de l'écart entre deux sondages : un candidat à deux dates, ou chez deux instituts."""
    return math.hypot(marge_1, marge_2)


def marge_meme_sondage(score_a, score_b, inscrits, z=1.96):
    """Marge de l'écart entre deux candidats d'un même sondage (scores en %)."""
    return z * math.sqrt((100 * (score_a + score_b) - (score_a - score_b) ** 2) / (PART_EXPRIMES * inscrits))


# Les quatre calculs de la partie 6
print(round(marge(31, 2059), 2))                                          # 2.42
print(round(marge(31, 2059, z=0.6745), 2))                                # 0.83
print(round(marge_meme_sondage(19, 17, 2059), 2))                         # 3.14
print(round(marge_deux_sondages(marge(19, 2059), marge(15, 1045)), 2))    # 3.33

# Les scores du sondage le plus récent du fichier, avec leur marge
with open("sondages.csv", encoding="utf-8", newline="") as fichier:
    premier_tour = [ligne for ligne in csv.DictReader(fichier) if ligne["tour"] == "1"]
recent = max(premier_tour, key=lambda ligne: ligne["terrain_fin"])["notice"]
for ligne in premier_tour:
    if ligne["notice"] == recent:
        score, inscrits = float(ligne["score_pct"]), int(ligne["echantillon"])
        print(f'{ligne["candidat"]:<22}{score:>5} %  ± {marge(score, inscrits):.1f}')
```

Et la vérification par simulation de « 19 fois sur 20 » et de « une fois sur deux », avec numpy :

```python
import numpy as np

alea = np.random.default_rng(2027)
p, n = 0.30, 1000                                         # valeur réelle, taille des sondages
scores = alea.binomial(n, p, 100_000) / n                 # cent mille sondages
m = 1.96 * np.sqrt(scores * (1 - scores) / n)             # la marge que chacun annonce
print((abs(scores - p) <= m).mean())                      # 0.949 : part des traits fins qui contiennent p
print((abs(scores - p) <= 0.6745 / 1.96 * m).mean())      # 0.486 : part des traits épais
```

Le second résultat n'est pas exactement 0,50 parce qu'un score de sondage ne prend pas toutes les valeurs : sur 1 000 personnes, il avance de 0,1 point en 0,1 point.

Dans le site, ces calculs se trouvent dans `script.js`. Les figures de ce document sont dessinées par `illustrations/figures.py`, qui demande numpy et matplotlib : changer une graine au début du fichier montre un autre tirage.

## 9. Glossaire

- **Biais** : erreur qui va toujours dans le même sens. Interroger plus de personnes ne la réduit pas.
- **Échantillon** : les personnes interrogées.
- **Écart-type** : ampleur habituelle des écarts d'une variable aléatoire autour de sa moyenne. C'est la racine carrée de la variance.
- **Effet d'institut** : écart durable entre les scores d'un institut et ceux des autres, dû à sa méthode.
- **Estimation** : valeur calculée sur l'échantillon pour approcher une valeur inconnue de la population.
- **Hypothèse** : dans un sondage, la liste des candidats proposée aux personnes interrogées.
- **Intervalle de confiance** : fourchette construite pour contenir la valeur réelle avec une fréquence choisie, 95 % ou 50 % dans le site.
- **Loi binomiale** : loi du nombre de succès parmi $`n`$ essais indépendants de même probabilité.
- **Loi normale** : la courbe en cloche, vers laquelle tend la répartition d'une moyenne.
- **Marge d'erreur** : demi-largeur de l'intervalle de confiance à 95 %, soit 1,96 écart-type.
- **Méthode de Monte-Carlo** : calcul par simulation d'un grand nombre de tirages au hasard.
- **Méthode des quotas** : construction d'un échantillon qui ressemble à la population pour quelques critères, sans tirage au hasard.
- **Population** : l'ensemble dont on veut connaître une caractéristique. Ici, les électeurs.
- **Redressement** : pondération des réponses, pour que l'échantillon ressemble davantage à la population.
- **Variable aléatoire** : nombre dont la valeur dépend du hasard. Ici, le score d'un sondage.
- **Variance** : moyenne des carrés des écarts à la moyenne.

## 10. Références

**Données et cadre légal**

- Données compilées par J'le savais à partir des notices déposées à la Commission des sondages, disponibles sur [data.gouv.fr](https://www.data.gouv.fr/datasets/sondages-de-la-presidentielle-2027-intentions-de-vote-au-premier-tour-et-duels-de-second-tour) (CC BY).
- [Commission des sondages](https://www.commission-des-sondages.fr/) : les notices de chaque sondage, et la [loi n° 77-808 du 19 juillet 1977](https://www.commission-des-sondages.fr/lois/lois.htm) relative à la publication et à la diffusion de certains sondages d'opinion.

**Théorie des sondages**

- Pascal Ardilly, *Les techniques de sondage*, Technip, 2006.
- Yves Tillé, *Théorie des sondages. Échantillonnage et estimation en populations finies*, Dunod, 2e édition, 2019.
- William G. Cochran, *Sampling Techniques*, Wiley, 3e édition, 1977.
- Leslie Kish, *Survey Sampling*, Wiley, 1965.
- Sharon L. Lohr, *Sampling: Design and Analysis*, CRC Press, 3e édition, 2021.

**Quotas et échantillons non aléatoires**

- Jean-Claude Deville, « [Une théorie des enquêtes par quotas](https://www150.statcan.gc.ca/n1/fr/catalogue/12-001-X199100214504) », *Techniques d'enquête*, vol. 17, n° 2, 1991.
- Pascal Ardilly, « [Peut-on se fier aux sondages empiriques ?](https://www.insee.fr/fr/information/7722109) », *Courrier des statistiques*, n° 10, Insee, 2023.

**Sondages électoraux**

- Houshmand Shirani-Mehr, David Rothschild, Sharad Goel et Andrew Gelman, « Disentangling Bias and Variance in Election Polls », *Journal of the American Statistical Association*, vol. 113, n° 522, 2018, p. 607-614.
- Simon Jackman, « Pooling the polls over an election campaign », *Australian Journal of Political Science*, vol. 40, n° 4, 2005, p. 499-517.

**Intervalles pour une proportion**

- Edwin B. Wilson, « Probable inference, the law of succession, and statistical inference », *Journal of the American Statistical Association*, vol. 22, 1927, p. 209-212.
- Lawrence D. Brown, T. Tony Cai et Anirban DasGupta, « Interval Estimation for a Binomial Proportion », *Statistical Science*, vol. 16, n° 2, 2001, p. 101-133.

## 11. Dans ce dépôt

Le site est fait de fichiers statiques, publiés tels quels par GitHub Pages. Pour le voir sur son ordinateur, il suffit de télécharger le dépôt et de double-cliquer sur `index.html`.

| Fichier | Rôle |
|---|---|
| `index.html` | tous les textes de la page |
| `script.js` | lecture des sondages, calculs, tableaux et graphiques |
| `style.css` | mise en page |
| `lib/` | Plotly, qui trace les graphiques, et la police Open Sans |
| `sondages.csv` | copie de secours des données, lue quand la source en ligne ne répond pas |
| `apercu.png` | image affichée quand le site est partagé |
| `illustrations/` | les images de ce document et `figures.py`, le script qui dessine les figures |
