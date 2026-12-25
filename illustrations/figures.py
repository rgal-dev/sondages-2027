"""Illustrations du README : une figure par notion de statistique des sondages.

Tout y est fictif ou simulé, jamais tiré de vrais sondages, et chaque image le dit.
Usage : python illustrations/figures.py (il faut numpy et matplotlib). Les graines fixent le hasard :
relancer le script redonne exactement les mêmes images.
"""
import math
import pathlib

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.lines import Line2D
from matplotlib.patches import Patch, PathPatch
from matplotlib.path import Path
from matplotlib.text import Text

# Réglages -----------------------------------------------------------------------

DOSSIER = pathlib.Path(__file__).resolve().parent
L, BORD = 7.2, 0.2                 # largeur des images et marge, en pouces (200 points par pouce : 1 440 pixels)
Z95, Z50 = 1.96, 0.6745            # nombre d'écarts-types : « 19 fois sur 20 » et « une fois sur deux »

# Les encres et les couleurs du site
ENCRE, GRIS, MUET, EFFACE, AXE, GRILLE = "#1d1f21", "#6b6f73", "#a8acb0", "#cfd2d4", "#c2c2c2", "#e7e7e7"
COMMUN = "#e2e4e5"                 # aplat discret : la partie commune à deux fourchettes
BLEU, ORANGE, VERT = "#257de0", "#f47230", "#00b894"

# Une graine par figure. Elles ont été choisies pour que chaque tirage soit typique de ce qu'il illustre :
# le critère est écrit dans la fonction qui s'en sert. Changez-les pour voir d'autres tirages.
GRAINES = {"echantillons": 2059, "entonnoir": 2046, "repartition": 2078, "fourchettes": 85,
           "fausses_alertes": 3, "effet_maison": 2030, "places": 2027}

plt.rcParams.update({
    "font.family": "sans-serif",
    "font.sans-serif": ["Segoe UI", "Open Sans", "Helvetica Neue", "Arial", "DejaVu Sans"],
    "font.size": 9.5, "text.color": ENCRE,
    "axes.edgecolor": AXE, "axes.linewidth": 0.6, "axes.labelcolor": GRIS, "axes.labelsize": 9.5, "axes.labelpad": 6,
    "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False,
    "xtick.color": GRIS, "ytick.color": GRIS, "xtick.labelsize": 9.5, "ytick.labelsize": 9.5,
    "xtick.major.size": 0, "ytick.major.size": 0, "xtick.major.pad": 6, "ytick.major.pad": 6,
    "grid.color": GRILLE, "grid.linewidth": 0.6, "axes.axisbelow": True,
    "legend.frameon": False, "legend.fontsize": 9.5,
    "figure.dpi": 200, "savefig.dpi": 200,
})
TIRETS = dict(color=GRIS, linewidth=1.0, dashes=(5, 3.5))                       # ligne de la valeur réelle
POINT = dict(marker="o", markersize=6.5, markeredgecolor="white", markeredgewidth=1.2, linestyle="none")


# Outils -------------------------------------------------------------------------

def nombre(x, decimales=None):
    """« 31 », « 34,5 » ; avec decimales, « 4,0 »."""
    texte = f"{x:.{1 if decimales is None else decimales}f}"
    return (texte.removesuffix(".0") if decimales is None else texte).replace(".", ",")


def entier(n):
    """« 1 000 », avec une espace qui ne se coupe pas."""
    return f"{n:,}".replace(",", "\u00a0")


def pourcents(valeurs):
    return [f"{nombre(v)} %" for v in valeurs]


def marge(p, n, z=Z95):
    """Marge d'erreur, en points, d'un score de p % mesuré sur n personnes."""
    return z * math.sqrt(p * (100 - p) / n)


def planche(hauteur, titre, sous_titre):
    """Une image, son titre, son sous-titre et sa toile : un repère gradué en pouces, pour y placer textes et dessins."""
    fig = plt.figure(figsize=(L, hauteur))
    toile = fig.add_axes([0, 0, 1, 1])
    toile.set(xlim=(0, L), ylim=(0, hauteur))
    toile.axis("off")
    toile.text(BORD, hauteur - 0.36, titre, fontsize=12.5, fontweight="semibold")
    toile.text(BORD, hauteur - 0.62, sous_titre, color=GRIS)
    return fig, toile


def repere(fig, gauche, bas, largeur, hauteur, **reglages):
    """Un repère placé en pouces depuis le coin bas gauche de l'image."""
    l, h = fig.get_size_inches()
    ax = fig.add_axes([gauche / l, bas / h, largeur / l, hauteur / h], facecolor="none")
    ax.set(**reglages)
    return ax


def barres(ax, bords, hauteurs, couleurs, jeu=1.2, rayon=2.4):
    """Barres d'histogramme : sommet arrondi, base carrée, séparées par un jeu (jeu et rayon en points)."""
    ecran, donnees = ax.transData, ax.transData.inverted()
    point = ax.figure.dpi / 72
    for gauche, droite, hauteur, couleur in zip(bords[:-1], bords[1:], hauteurs, couleurs):
        if hauteur <= 0:
            continue
        (x0, y0), (x1, y1) = ecran.transform([(gauche, 0), (droite, hauteur)])
        x0, x1 = x0 + jeu * point / 2, x1 - jeu * point / 2
        r = min(rayon * point, (x1 - x0) / 2, y1 - y0)
        sommets = [(x0, y0), (x0, y1 - r), (x0, y1), (x0 + r, y1), (x1 - r, y1), (x1, y1), (x1, y1 - r), (x1, y0), (x0, y0)]
        codes = [Path.MOVETO, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CURVE3, Path.CURVE3, Path.LINETO, Path.CLOSEPOLY]
        ax.add_patch(PathPatch(Path(donnees.transform(sommets), codes), facecolor=couleur, edgecolor="none"))


def crochet(ax, x0, x1, y, patte):
    """Crochet de mesure, comme dans la clé de lecture du site."""
    ax.plot([x0, x0, x1, x1], [y + patte, y, y, y + patte], color=GRIS, linewidth=0.8, solid_joinstyle="miter")


def legende(toile, y, entrees, x=BORD, couleur=ENCRE):
    """Légende sur une ligne : pour chaque entrée, un style de trait (ou la couleur d'un aplat) et son texte."""
    for style, texte in entrees:
        if isinstance(style, str):
            toile.fill_between([x, x + 0.14], y - 0.07, y + 0.07, color=style, linewidth=0)
            x += 0.22
        else:
            toile.plot([x, x + 0.15, x + 0.3], [y] * 3, **{"markevery": [1], **style})
            x += 0.38
        cadre = toile.text(x, y, texte, color=couleur, va="center").get_window_extent()
        x = toile.transData.inverted().transform(cadre.p1)[0] + 0.3


def enregistrer(fig, nom):
    """Écrit l'image, après avoir vérifié qu'aucun texte n'en dépasse."""
    fig.canvas.draw()
    largeur, hauteur = fig.canvas.get_width_height()
    for texte in fig.findobj(Text):
        if texte.get_text().strip() and texte.get_visible():
            cadre = texte.get_window_extent()
            assert cadre.x0 >= 0 and cadre.x1 <= largeur and cadre.y0 >= 0 and cadre.y1 <= hauteur, f"{nom} : « {texte.get_text()} » dépasse de l'image"
    fig.savefig(DOSSIER / f"{nom}.png", facecolor="white", metadata={"Software": None}, pil_kwargs={"optimize": True})
    plt.close(fig)


# 1. Un score change d'un échantillon à l'autre -------------------------------------

def tirer_echantillons(graine):
    """La population (500 points mélangés, dont 150 pour A) et les voix pour A dans trois échantillons de 100 personnes."""
    alea = np.random.default_rng(graine)
    return alea.permutation(500) < 150, alea.binomial(100, 0.30, 3)


def echantillons():
    population, voix = tirer_echantillons(GRAINES["echantillons"])
    h = 3.5
    fig, toile = planche(h, "Même population, trois échantillons, trois scores",
                         "Simulation : 30 % des électeurs votent pour A ; on en interroge 100 au hasard, trois fois")
    haut = h - 1.16
    toile.text(BORD, haut + 0.12, "Tous les électeurs", fontweight="semibold")
    colonne, rang = np.divmod(np.arange(500), 20)
    pas = 0.096
    toile.scatter(BORD + pas * (colonne + 0.5), haut - pas * (rang + 0.5), s=17, linewidths=0,
                  color=list(np.where(population, BLEU, EFFACE)))
    for x, couleur, texte in [(BORD, BLEU, "vote pour A"), (BORD + 1.05, EFFACE, "autre vote")]:
        toile.scatter(x + 0.05, haut - 20 * pas - 0.2, s=30, linewidths=0, color=couleur)
        toile.text(x + 0.16, haut - 20 * pas - 0.2, texte, color=GRIS, va="center")

    pas, gauche = 0.115, 3.05
    toile.text(gauche, haut + 0.12, "Trois échantillons de 100 personnes", fontweight="semibold")
    rang, colonne = np.divmod(np.arange(100), 10)
    for k, n in enumerate(voix):
        x = gauche + k * 1.4
        toile.scatter(x + pas * (colonne + 0.5), haut - pas * (rang + 0.5), s=30, linewidths=0,
                      color=list(np.where(np.arange(100) < n, BLEU, EFFACE)))
        toile.text(x, haut - 10 * pas - 0.44, f"{n} %", fontsize=16, fontweight="semibold")
        toile.text(x, haut - 10 * pas - 0.68, f"{n} voix sur 100", color=GRIS)
    enregistrer(fig, "echantillons")


# 2. Loi des grands nombres : le score se stabilise ----------------------------------

def suivre_sondages(graine):
    """Score de A (en %) au fil des réponses, dans huit sondages de 2 000 personnes."""
    alea = np.random.default_rng(graine)
    return 100 * np.cumsum(alea.random((8, 2000)) < 0.30, axis=1) / np.arange(1, 2001)


def entonnoir():
    parcours = suivre_sondages(GRAINES["entonnoir"])
    n = np.arange(1, 2001)
    demi = np.array([marge(30, k) for k in n])
    h = 3.95
    fig, _ = planche(h, "Plus on interroge de personnes, plus le score se stabilise",
                     "Simulation : score de A au fil des réponses, dans huit sondages d'une population où A obtient 30 %")
    ax = repere(fig, 0.62, 0.62, L - 0.62 - 0.3, h - 0.62 - 0.95, xlim=(0, 2040), ylim=(20, 40))
    ax.set_xticks(range(0, 2001, 500), [entier(k) for k in range(0, 2001, 500)])
    ax.set_yticks(range(20, 41, 5), pourcents(range(20, 41, 5)))
    ax.set_xlabel("Nombre de personnes interrogées")
    ax.grid(axis="y")
    ax.fill_between(n[19:], 30 - demi[19:], 30 + demi[19:], color=BLEU, alpha=0.10, linewidth=0)
    for ligne in parcours[1:]:
        ax.plot(n[9:], ligne[9:], color=AXE, linewidth=0.9)
    ax.axhline(30, **TIRETS)
    ax.plot(n[9:], parcours[0][9:], color=BLEU, linewidth=1.5)
    for k, cote in [(500, "left"), (2000, "right")]:
        ax.plot([k, k], [30 - demi[k - 1], 30 + demi[k - 1]], color=ENCRE, linewidth=0.8, marker="_", markersize=5)
        ax.text(k + (25 if cote == "left" else -25), 30 + demi[k - 1] + (0.45 if cote == "left" else 1.0),
                f"{entier(k)} personnes : ± {nombre(demi[k - 1], 1)} points", ha=cote)
    ax.legend(handles=[Line2D([], [], color=BLEU, linewidth=1.5, label="un sondage, suivi réponse après réponse"),
                       Line2D([], [], color=AXE, linewidth=0.9, label="sept autres sondages"),
                       Line2D([], [], label="valeur réelle : 30 %", **TIRETS),
                       Patch(color=BLEU, alpha=0.10, linewidth=0, label="là où se trouvent 19 sondages sur 20")],
              loc="lower right", borderaxespad=0.2, handlelength=2.2, labelspacing=0.35)
    enregistrer(fig, "entonnoir")


# 3. Théorème central limite : la cloche ---------------------------------------------

def refaire_sondage(graine):
    """Score de A (en %) dans 1 000 sondages de 1 000 personnes."""
    return np.random.default_rng(graine).binomial(1000, 0.30, 1000) / 10


def repartition():
    scores = refaire_sondage(GRAINES["repartition"])
    demi95, demi50 = marge(30, 1000), marge(30, 1000, Z50)
    dans95, dans50 = (int((np.abs(scores - 30) <= demi).sum()) for demi in (demi95, demi50))
    bords = 30 + 0.3 * (np.arange(-17, 19) - 0.5)           # tranches de 0,3 point : trois scores possibles par tranche
    effectifs, _ = np.histogram(scores, bords)
    assert effectifs.sum() == len(scores), "un sondage sort du cadre"
    centres = (bords[:-1] + bords[1:]) / 2
    h = 4.9
    fig, toile = planche(h, "Mille sondages de la même population dessinent une cloche",
                     "Simulation : 1 000 sondages de 1 000 personnes, dans une population où A obtient 30 %")
    gauche, largeur, bas = 0.62, L - 0.62 - 0.3, 1.5
    legende(toile, h - 0.925, [(BLEU, f"à moins de {nombre(demi95, 1)} points de la valeur réelle : {dans95} sondages"),
                               (ORANGE, f"plus loin : {len(scores) - dans95} sondages")])
    ax = repere(fig, gauche, bas, largeur, h - bas - 1.4, xlim=(24.6, 35.4), ylim=(0, 100))
    ax.set_xticks(range(26, 35, 2), pourcents(range(26, 35, 2)))
    ax.set_yticks(range(0, 101, 20))
    ax.grid(axis="y")
    ax.spines["bottom"].set_zorder(5)
    barres(ax, bords, effectifs, [BLEU if abs(c - 30) < demi95 else ORANGE for c in centres])
    ax.axvline(30, **TIRETS)
    x = np.linspace(24.6, 35.4, 300)
    ecart_type = demi95 / Z95
    ax.plot(x, len(scores) * 0.3 * np.exp(-0.5 * ((x - 30) / ecart_type) ** 2) / (ecart_type * math.sqrt(2 * math.pi)), color=ENCRE, linewidth=1.1)
    ax.text(31.75, 52, "courbe prévue par la théorie\n(loi normale)", va="center", linespacing=1.35)
    ax.text(30, 101.5, "valeur réelle : 30 %", color=GRIS, ha="center", va="bottom")
    ax.text(24.6, 101.5, "Nombre de sondages", color=GRIS, va="bottom")

    sous = repere(fig, gauche, 0.1, largeur, bas - 0.45, xlim=(24.6, 35.4), ylim=(0, 1))
    sous.axis("off")
    for y, demi, texte in [(0.80, demi50, f"environ la moitié des sondages ({dans50} sur {entier(len(scores))})"),
                           (0.30, demi95, f"environ 19 sondages sur 20 ({dans95} sur {entier(len(scores))})")]:
        crochet(sous, 30 - demi, 30 + demi, y, 0.09)
        sous.text(30, y - 0.07, f"{texte} : entre {nombre(30 - demi, 1)} et {nombre(30 + demi, 1)} %", ha="center", va="top")
    enregistrer(fig, "repartition")


# 4. Intervalle de confiance : 19 fois sur 20, une fois sur deux ------------------------

def tirer_vingt_sondages(graine):
    """Vingt sondages de 1 000 personnes : scores de A, demi-largeurs du trait fin et du trait épais (en points)."""
    scores = np.random.default_rng(graine).binomial(1000, 0.30, 20) / 10
    ecart_type = np.sqrt(scores * (100 - scores) / 1000)
    return scores, Z95 * ecart_type, Z50 * ecart_type


def fourchettes():
    # Graine choisie pour que le tirage tombe juste : 19 traits fins et 10 traits épais contiennent la valeur réelle.
    # D'un tirage à l'autre, on en compte plutôt entre 17 et 20, et entre 6 et 14.
    scores, demi95, demi50 = tirer_vingt_sondages(GRAINES["fourchettes"])
    h = 5.05
    fig, toile = planche(h, "Vingt sondages, vingt fourchettes",
                         "Simulation : 20 sondages de 1 000 personnes, dans une population où A obtient 30 %")
    legende(toile, h - 0.925, [(dict(color=BLEU, linewidth=1.6), "contient la valeur réelle"),
                               (dict(color=ORANGE, linewidth=1.6), "passe à côté"), (TIRETS, "valeur réelle : 30 %")])
    bas, haut, gauche, jeu = 0.48, h - 1.62, 0.62, 0.35
    largeur = (L - gauche - BORD - jeu) / 2
    rangs = np.arange(1, 21)
    for k, (demi, nom) in enumerate([(demi95, "Trait fin"), (demi50, "Trait épais")]):
        dedans = np.abs(scores - 30) <= demi
        ax = repere(fig, gauche + k * (largeur + jeu), bas, largeur, haut - bas, xlim=(23.3, 36.1), ylim=(20.7, 0.3))
        ax.set_xticks(range(26, 35, 2), pourcents(range(26, 35, 2)))
        ax.set_yticks(*([], []) if k else ([1, 5, 10, 15, 20], [f"n° {i}" for i in (1, 5, 10, 15, 20)]))
        ax.grid(axis="x")
        ax.axvline(30, **TIRETS)
        if k:  # sous le trait épais, le rappel du trait fin
            ax.hlines(rangs, scores - demi95, scores + demi95, color=EFFACE, linewidth=1.3)
        for couleur, lesquels in [(BLEU, dedans), (ORANGE, ~dedans)]:
            ax.hlines(rangs[lesquels], (scores - demi)[lesquels], (scores + demi)[lesquels], color=couleur, linewidth=3.4 if k else 1.3)
            ax.plot(scores[lesquels], rangs[lesquels], color=couleur, **POINT)
        x = gauche + k * (largeur + jeu)
        toile.text(x, haut + 0.32, nom, fontweight="semibold")
        toile.text(x, haut + 0.1, f"{int(dedans.sum())} sur 20 contiennent la valeur réelle", color=GRIS)
    enregistrer(fig, "fourchettes")


# 5. Comparer deux scores : l'écart a sa propre marge -----------------------------------

def ecarts():
    n = 1000
    cas = [  # texte, noms des deux traits, scores, même sondage ?
        ("Deux sondages : A à 30 %, puis à 32 %", ("1er sondage", "2e sondage"), (30, 32), False),
        ("Deux sondages : A à 30 %, puis à 35 %", ("1er sondage", "2e sondage"), (30, 35), False),
        ("Un seul sondage : A à 30 %, B à 26 %", ("candidat A", "candidat B"), (30, 26), True),
    ]
    h, bloc = 4.85, 1.0
    fig, toile = planche(h, "Pour comparer deux scores, regardez leur écart et sa marge",
                         "Exemple fictif : sondages de 1 000 personnes ; les traits sont les fourchettes « 19 fois sur 20 »")
    legende(toile, h - 0.925, [(COMMUN, "partie commune aux deux fourchettes")], couleur=GRIS)
    bas, haut = 0.72, h - 1.22
    g1, l1, g2 = BORD, 4.05, 4.75
    l2 = L - BORD - g2
    scores = repere(fig, g1, bas, l1, haut - bas, xlim=(19, 38.5), ylim=(0, haut - bas))
    scores.set_xticks(range(20, 39, 4), pourcents(range(20, 39, 4)))
    ecart = repere(fig, g2, bas, l2, haut - bas, xlim=(-3.2, 10.2), ylim=(0, haut - bas))
    ecart.set_xticks([0, 5, 10], ["0", "+5", "+10"])
    for ax, largeur, gauche, titre in [(scores, l1, g1, "Scores"), (ecart, l2, g2, "Écart, en points")]:
        ax.set_yticks([])
        toile.text(gauche + largeur / 2, bas - 0.46, titre, color=GRIS, ha="center")
    for k, (texte, noms, (a, b), meme) in enumerate(cas):
        sommet = haut - bas - k * bloc
        scores.vlines(scores.get_xticks(), sommet - 0.88, sommet - 0.32, color=GRILLE, linewidth=0.6, zorder=0)
        ecart.vlines([5, 10], sommet - 0.88, sommet - 0.32, color=GRILLE, linewidth=0.6, zorder=0)
        ecart.vlines(0, sommet - 0.88, sommet - 0.32, color=AXE, linewidth=1.0, zorder=0)
        ma, mb = marge(a, n), marge(b, n)
        # Dans un même sondage, ce que l'un gagne, l'autre le perd : la marge de l'écart en est élargie
        m = Z95 * math.sqrt((100 * (a + b) - (a - b) ** 2) / n) if meme else math.hypot(ma, mb)
        d = abs(a - b)
        y = [sommet - 0.48, sommet - 0.70]
        commun = (max(a - ma, b - mb), min(a + ma, b + mb))
        scores.fill_between(commun, y[0] + 0.09, y[1] - 0.09, color=COMMUN, linewidth=0)
        for yi, nom, p, mp in zip(y, noms, (a, b), (ma, mb)):
            scores.hlines(yi, p - mp, p + mp, color=BLEU, linewidth=1.3)
            scores.plot(p, yi, color=BLEU, **POINT)
            scores.text(p - mp - 0.35, yi, nom, color=GRIS, fontsize=8.5, ha="right", va="center")
        toile.text(g1, bas + sommet - 0.2, texte, fontweight="semibold")
        au_dela = d > m
        couleur = BLEU if au_dela else MUET
        ecart.hlines(sommet - 0.59, d - m, d + m, color=couleur, linewidth=1.3)
        ecart.plot(d, sommet - 0.59, color=couleur, **POINT)
        toile.text(g2, bas + sommet - 0.2, f"{nombre(d)} ± {nombre(m, 1)} : " + ("au-delà de la marge" if au_dela else "dans la marge"),
                   fontweight="semibold" if au_dela else "normal")
    enregistrer(fig, "ecarts")


# 6. Comparaisons multiples : une fausse alerte sur vingt ----------------------------------

def mesurer_deux_fois(graine):
    """Quarante scores mesurés par deux sondages de 1 000 personnes, sans changement réel : écart ÷ marge de l'écart."""
    alea = np.random.default_rng(graine)
    p = alea.choice([0.06, 0.08, 0.11, 0.14, 0.18, 0.22, 0.27, 0.31], 40)
    avant, apres = alea.binomial(1000, p) / 10, alea.binomial(1000, p) / 10
    return (apres - avant) / (Z95 * np.sqrt((avant * (100 - avant) + apres * (100 - apres)) / 1000))


def fausses_alertes():
    # Graine choisie pour que le tirage tombe sur la fréquence attendue : 2 écarts sur 40 (1 sur 20) au-delà de la marge.
    rapports = mesurer_deux_fois(GRAINES["fausses_alertes"])
    dehors = np.abs(rapports) > 1
    h = 2.95
    fig, _ = planche(h, f"Rien n'a bougé, et pourtant {int(dehors.sum())} écarts sur {len(rapports)} dépassent la marge",
                     "Simulation : 40 scores mesurés deux fois, par des sondages de 1 000 personnes, sans aucun changement réel")
    ax = repere(fig, BORD, 0.72, L - 2 * BORD, h - 0.72 - 1.0, xlim=(-1.65, 1.65), ylim=(0, 6.2))
    ax.set_xticks([-1, 0, 1], ["− 1 fois la marge", "aucun écart", "+ 1 fois la marge"])
    ax.set_yticks([])
    ax.set_xlabel("Écart entre les deux sondages, rapporté à sa marge d'erreur")
    ax.axvspan(-1, 1, color=GRILLE, alpha=0.6, linewidth=0)
    piles = {}
    for r, loin in sorted(zip(rapports, dehors), key=lambda couple: abs(couple[0])):
        colonne = round(r / 0.1)
        piles[colonne] = piles.get(colonne, 0) + 1
        ax.plot(0.1 * colonne, piles[colonne] - 0.35, color=ORANGE if loin else BLEU, **{**POINT, "markersize": 9.5})
    ax.text(0, 6.05, "dans la marge", color=GRIS, ha="center", va="top")
    for x, cote in [(-1.06, "right"), (1.06, "left")]:
        ax.text(x, 6.05, "au-delà", color=GRIS, ha=cote, va="top")
    enregistrer(fig, "fausses-alertes")


# 7. Effet d'institut : le hasard s'annule en moyenne, pas la méthode --------------------

BIAIS = 2.5      # points ajoutés par la méthode de l'institut 3


def mesurer_huit_mois(graine):
    """Score réel de A sur huit mois (de 20 à 23 %) et scores publiés par trois instituts (1 000 personnes par sondage)."""
    alea = np.random.default_rng(graine)
    reel = np.linspace(20, 23, 8)
    return reel, [alea.binomial(1000, (reel + biais) / 100) / 10 for biais in (0, 0, BIAIS)]


def effet_maison():
    reel, mesures = mesurer_huit_mois(GRAINES["effet_maison"])
    mois = np.arange(1, 9)
    h = 4.0
    fig, toile = planche(h, "Le hasard s'annule en moyenne, pas la méthode",
                         f"Simulation : trois instituts fictifs sondent le même candidat ; la méthode du 3e lui ajoute {nombre(BIAIS)} points")
    ax = repere(fig, 0.62, 0.5, L - 0.62 - 0.3, h - 0.5 - 1.25, xlim=(0.7, 8.3), ylim=(16, 29))
    ax.set_xticks(mois, ["mois 1"] + [str(m) for m in mois[1:]])
    ax.set_yticks(range(16, 29, 4), pourcents(range(16, 29, 4)))
    ax.grid(axis="y")
    ax.plot(mois, reel, **TIRETS)
    styles = [dict(color=c, linewidth=1.5, marker="o", markersize=6.5, markeredgecolor="white", markeredgewidth=1.2) for c in (BLEU, ORANGE, VERT)]
    for style, mesure in zip(styles, mesures):
        ax.plot(mois, mesure, **style)
    legende(toile, h - 0.925, [*zip(styles, ["institut 1", "institut 2", "institut 3"]), (TIRETS, "valeur réelle")])
    moyennes = [float(np.mean(mesure - reel)) for mesure in mesures]
    toile.text(BORD, h - 1.18, "Écart moyen à la valeur réelle : " + " ; ".join(
        f"institut {k + 1}, {'+' if m > 0 else '−'} {nombre(abs(m), 1)} point" + ("s" if abs(m) >= 2 else "") for k, m in enumerate(moyennes)), color=GRIS)
    enregistrer(fig, "effet-maison")


# 8. Les places qu'un sondage permet d'attribuer ---------------------------------------

def places_possibles(scores, n, graine, tirages=4000):
    """Meilleure et moins bonne place de chaque candidat, 19 fois sur 20, quand le sondage est refait par simulation."""
    alea = np.random.default_rng(graine)
    voix = alea.multinomial(n, np.append(scores, 100 - sum(scores)) / 100, tirages)[:, :-1]     # dernière case : les autres candidats
    rangs = np.sort((-(voix + alea.random(voix.shape))).argsort(axis=1).argsort(axis=1) + 1, axis=0)   # le hasard départage les ex æquo
    return rangs[tirages // 40], rangs[-tirages // 40 - 1]      # sur 4 000 tirages classés : le 101e et le 3 900e


def ordinal(k):
    return "1re" if k == 1 else f"{k}e"


def places():
    noms, scores, n = "ABCDEF", np.array([31, 17, 15.5, 14, 11.5, 6]), 1000
    meilleure, moins_bonne = places_possibles(scores, n, GRAINES["places"])
    h, pas = 3.75, 0.36
    fig, toile = planche(h, "Un même sondage, plusieurs classements possibles",
                         f"Exemple fictif : un sondage de {entier(n)} personnes, refait 4 000 fois par simulation")
    bas, haut, g1, l1, g2 = 0.5, h - 1.5, 1.05, 3.3, 4.75
    l2 = L - BORD - g2
    y = np.arange(len(noms))
    gauche = repere(fig, g1, bas, l1, haut - bas, xlim=(2, 36), ylim=(len(noms) - 0.5, -0.5))
    gauche.set_xticks(range(5, 36, 5), pourcents(range(5, 36, 5)))
    gauche.set_yticks(y, [f"Candidat {nom}" for nom in noms])
    gauche.tick_params(axis="y", labelcolor=ENCRE, pad=10)
    gauche.grid(axis="x")
    demi = np.array([marge(p, n) for p in scores])
    gauche.hlines(y, scores - demi, scores + demi, color=BLEU, linewidth=1.3)
    gauche.plot(scores, y, color=BLEU, **POINT)
    droite = repere(fig, g2, bas, l2, haut - bas, xlim=(0.5, len(noms) + 0.5), ylim=(len(noms) - 0.5, -0.5))
    droite.set_xticks(y + 1, [ordinal(k) for k in y + 1])
    droite.set_yticks([])
    droite.grid(axis="x")
    droite.hlines(y, meilleure - 0.001, moins_bonne + 0.001, color=BLEU, alpha=0.28, linewidth=9, capstyle="round")
    droite.plot(y + 1, y, color=BLEU, **POINT)
    toile.text(g1, haut + 0.42, "Scores publiés", fontweight="semibold")
    legende(toile, haut + 0.2, [(dict(color=BLEU, linewidth=1.3), "fourchette « 19 fois sur 20 »")], x=g1, couleur=GRIS)
    toile.text(g2, haut + 0.42, "Places possibles", fontweight="semibold")
    toile.plot([g2 + 0.06, g2 + 0.3], [haut + 0.2] * 2, color=BLEU, alpha=0.28, linewidth=9, solid_capstyle="round")
    toile.text(g2 + 0.46, haut + 0.2, "places tenues 19 fois sur 20", color=GRIS, va="center")
    enregistrer(fig, "places")
    return dict(zip(noms, zip(scores, meilleure, moins_bonne)))


if __name__ == "__main__":
    for dessiner in (echantillons, entonnoir, repartition, fourchettes, ecarts, fausses_alertes, effet_maison, places):
        dessiner()
        print("illustrations/" + dessiner.__name__)
