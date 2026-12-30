// Présidentielle 2027, premier tour : lit les sondages, fait les calculs et remplit index.html,
// où se trouvent tous les textes. Pour voir la page sur ce PC : double-cliquer sur index.html.

// Réglages -----------------------------------------------------------------------

// Fichier des sondages, cherché dans l'ordre à trois adresses
const SOURCES = [
  // le lien stable de data.gouv.fr (son API tabulaire a quelques sondages de retard)
  "https://www.data.gouv.fr/api/1/datasets/r/a650e79c-8688-4375-8c62-7893fe200c57",
  // l'adresse où il mène aujourd'hui, pour Google, à qui data.gouv.fr interdit de suivre ce lien
  "https://jlesavais.fr/donnees/sondages-presidentielle-2027.csv",
  // la copie de secours, dans ce dossier : à remplacer de temps en temps par un fichier récent
  "sondages.csv"
];

// Journal des visites : code du site créé sur goatcounter.com (vide : aucun compteur)
const COMPTEUR = "rgal-dev";

// Les scores sont en % des suffrages exprimés, mais le fichier ne donne que l'échantillon
// d'inscrits. Part d'exprimés relevée dans 34 notices : de 58 à 78 %, médiane 68 %.
const PART_EXPRIMES = 0.68;

// Hypothèse constante : on ne compare que les sondages qui testent ces quatre candidats à la fois.
// À mettre à jour si l'un d'eux se retire, en écartant alors les sondages qui le testent encore,
// et en relisant index.html, où leurs noms et le mot « quatre » sont écrits en toutes lettres.
const HYPOTHESE = ["attal", "philippe", "retailleau", "lisnard"];

// « Où en est-on ? » : le trait fin est la marge à 95 % (19 fois sur 20, soit 1,96 écart-type). Le trait épais
// est la fourchette « une fois sur deux » (0,6745 écart-type) : un tiers de cette marge.
const MOITIE = 0.6745 / 1.96;

// Un style fixe par institut (un nouvel institut sera gris et rond)
const STYLES = {
  "Ifop": ["#257de0", "circle"],
  "OpinionWay": ["#ec4647", "square"],
  "Toluna Harris Interactive": ["#008a17", "diamond"],
  "Cluster17": ["#00b894", "triangle-up"],
  "Elabe": ["#f2a600", "triangle-down"],
  "Ipsos BVA": ["#6a4ce2", "cross"],
  "YouGov": ["#ee7fac", "x"],
  "Odoxa": ["#f47230", "star"]
};
const style = institut => STYLES[institut] || ["#666666", "circle"];
// Les couleurs de style.css dont les graphiques ont besoin, et le gris d'un point effacé
const ENCRE = "#1d1f21", GRIS = "#6b6f73", EFFACE = "#cfd2d4";

// Lecture ------------------------------------------------------------------------

// Une ligne du fichier devient un objet { colonne: valeur }
function lireCsv(texte) {
  const table = [[]];
  for (const [, valeur, fin] of texte.trim().matchAll(/("(?:[^"]|"")*"|[^,\r\n"]*)(,|\r?\n|$)/g)) {
    table[table.length - 1].push(valeur.replace(/^"|"$/g, "").replace(/""/g, '"'));
    if (!fin) break;
    if (fin !== ",") table.push([]);
  }
  const [colonnes, ...lignes] = table;
  return lignes.map(ligne => Object.fromEntries(colonnes.map((nom, i) => [nom, ligne[i]])));
}

// La première source qui répond avec des sondages exploitables ; une source en ligne a cinq secondes pour le faire
async function charger() {
  for (const source of SOURCES) {
    try {
      const reponse = await fetch(source, source.startsWith("https") ? { signal: AbortSignal.timeout(5000) } : {});
      if (reponse.ok) return calculer(lireCsv(await reponse.text()));
    } catch (erreur) {
      console.warn("Source écartée :", source, erreur);
    }
  }
}

// Calculs ------------------------------------------------------------------------

// Range une liste en groupes de même clé, dans l'ordre où les clés apparaissent
function groupes(liste, cle) {
  const parCle = new Map();
  for (const x of liste) parCle.set(cle(x), [...(parCle.get(cle(x)) || []), x]);
  return [...parCle.values()];
}
const dernier = liste => liste[liste.length - 1];
const moyenne = nombres => nombres.reduce((a, b) => a + b, 0) / nombres.length;
const distincts = (liste, cle) => new Set(liste.map(cle)).size;
const jour = date => Date.parse(date) / 864e5;

function calculer(fichier) {
  let sondages = fichier.filter(l => l.tour === "1").map(l => {
    const score = +l.score_pct;
    const p = Math.max(score, 0.5); // un score publié à 0 est un arrondi : compté comme 0,5
    return {
      notice: l.notice, id: l.candidat_id, candidat: l.candidat, score, echantillon: +l.echantillon,
      institut: l.institut === "Ifop-Fiducial" ? "Ifop" : l.institut,
      date: l.terrain_fin || l.publication,
      marge: 1.96 * Math.sqrt(p * (100 - p) / (PART_EXPRIMES * l.echantillon)) // à 95 %, en points
    };
  });
  for (const notice of groupes(sondages, l => l.notice)) {
    const comparable = HYPOTHESE.every(id => notice.some(l => l.id === id));
    for (const l of notice) Object.assign(l, { comparable, candidats: notice.length });
  }
  // un même terrain publié dans deux notices : on garde la liste de candidats la plus large
  sondages = groupes(sondages, l => [l.institut, l.date, l.candidat].join())
    .map(memes => memes.reduce((a, b) => b.candidats > a.candidats ? b : a))
    .sort((a, b) => jour(a.date) - jour(b.date));

  // Candidats testés au moins deux fois par un même institut, par dernier score décroissant
  const suivis = new Set(groupes(sondages, l => [l.candidat, l.institut].join()).filter(g => g.length > 1).flat());
  const candidats = groupes(sondages.filter(l => suivis.has(l)), l => l.candidat)
    .sort((a, b) => dernier(b).score - dernier(a).score).map(g => g[0].candidat);

  // Instituts, du plus au moins actif
  const instituts = groupes(sondages, l => l.institut)
    .map(g => ({ nom: g[0].institut, dates: distincts(g, l => l.date) }))
    .sort((a, b) => b.dates - a.dates || (a.nom < b.nom ? -1 : 1)).map(i => i.nom);

  const retenus = sondages.filter(l => l.comparable);
  const parInstitut = groupes(retenus, l => l.institut);

  // « Où en est-on ? » : dernier sondage de chaque institut sur trois semaines, à hypothèse constante,
  // pour les candidats au-dessus de 5 % en moyenne, par score moyen décroissant
  const finale = jour(dernier(retenus).date);
  const derniers = new Map(parInstitut.map(g => [g[0].institut, dernier(g).date]));
  const photo = groupes(retenus.filter(l => l.date === derniers.get(l.institut) && jour(l.date) >= finale - 21), l => l.candidat)
    .map(lignes => ({ candidat: lignes[0].candidat, lignes, score: moyenne(lignes.map(l => l.score)) }))
    .filter(c => c.score >= 5)
    .sort((a, b) => b.score - a.score || a.candidat.localeCompare(b.candidat, "fr"));
  // Ces sondages, du plus récent au plus ancien (à date égale, l'institut le plus actif d'abord), chacun avec
  // tous les candidats qu'il teste
  const terrains = instituts.filter(i => photo.some(c => c.lignes.some(l => l.institut === i)))
    .map(institut => {
      const scores = retenus.filter(l => l.institut === institut && l.date === derniers.get(institut));
      return { institut, date: scores[0].date, echantillon: scores[0].echantillon, scores };
    })
    .sort((a, b) => jour(b.date) - jour(a.date));

  // « Qui bouge vraiment ? » : écart entre le premier et le dernier sondage de chaque institut,
  // à hypothèse constante et avec au moins deux mois de recul
  const mouvements = parInstitut.flatMap(g => {
    const [debut, fin] = [g[0].date, dernier(g).date];
    if (jour(fin) - jour(debut) < 60) return [];
    return groupes(g.filter(l => l.date === debut || l.date === fin), l => l.candidat)
      .filter(paire => paire.length === 2)
      .map(([a, b]) => ({
        institut: a.institut, candidat: a.candidat, debut, fin, ecart: b.score - a.score,
        marge: Math.hypot(a.marge, b.marge) // marge d'une différence entre deux sondages
      }));
  });

  return { fichier, sondages, retenus, candidats, instituts, photo, terrains, mouvements };
}

// Le score d'un candidat dans un sondage de « Où en est-on ? » (rien s'il n'y est pas testé)
const ligne = (terrain, candidat) => terrain.scores.find(l => l.candidat === candidat);

// Hasard reproductible (mulberry32) et loi normale : la page affiche les mêmes places à chaque visite
function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const normale = alea => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());

// Places qu'un sondage permet d'attribuer à chacun de ses candidats : [la meilleure, la moins bonne]. Le sondage
// est refait 4 000 fois par simulation auprès d'un autre échantillon, et l'on garde les places occupées 19 fois
// sur 20. Les scores bougent ensemble, comme dans un vrai tirage : variance p(1 − p)/n pour chacun, covariance
// −p1 × p2/n entre deux.
function places(terrain) {
  if (terrain.places) return terrain.places; // déjà calculées
  const s = terrain.scores, alea = hasard(2027), racine = Math.sqrt(PART_EXPRIMES * terrain.echantillon);
  const total = s.reduce((t, l) => t + Math.max(l.score, 0.5), 0), p = s.map(l => Math.max(l.score, 0.5) / total);
  const releves = s.map(() => []);
  for (let t = 0; t < 4000; t++) {
    const g = p.map(q => Math.sqrt(q) * normale(alea)), somme = g.reduce((a, b) => a + b, 0);
    const x = s.map((l, k) => Math.max(l.score + 100 * (g[k] - p[k] * somme) / racine, 0));
    s.map((l, k) => k).sort((a, b) => x[b] - x[a]).forEach((k, rang) => releves[k].push(rang + 1));
  }
  return terrain.places = new Map(s.map((l, k) => {
    const r = releves[k].sort((a, b) => a - b);
    return [l.candidat, [r[100], r[3899]]];
  }));
}

// Textes et tableau ---------------------------------------------------------------

const $ = id => document.getElementById(id);
function el(nom, proprietes, ...contenu) {
  const element = Object.assign(document.createElement(nom), proprietes);
  element.append(...contenu);
  return element;
}
const nombre = (x, decimales) => x.toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales || 2 });
const jjmm = date => date.slice(8) + "/" + date.slice(5, 7);
const jjmmaaaa = date => jjmm(date) + "/" + date.slice(0, 4);
// « 32 » suivi d'une décimale invisible, pour s'aligner sous « 31,5 »
const aligner = x => [nombre(x), ...(Number.isInteger(x) ? [el("i", {}, ",0")] : [])];
// « Toluna Harris Interactive » perd son dernier mot sur téléphone
const nomCourt = nom => [nom.split(" ").slice(0, 2).join(" "), el("span", { className: "large" }, nom.split(" ").slice(2).map(mot => " " + mot).join(""))];
// « Marine Le Pen » devient « Le Pen »
const nomDeFamille = candidat => candidat.slice(candidat.indexOf(" ") + 1);
// « Mélenchon et Lisnard », « Mélenchon, Lisnard et Glucksmann »
const enumerer = noms => noms.length < 2 ? noms.join() : `${noms.slice(0, -1).join(", ")} et ${dernier(noms)}`;
// « 1 jour », « 21 jours » ; « +1,5 » ou « −2 »
const pluriel = (x, mot) => `${nombre(Math.abs(x))} ${mot}${Math.abs(x) < 2 ? "" : "s"}`;
const signe = x => x > 0 ? "+" : x < 0 ? "−" : "";
// « 1re place », « 2e ou 3e place », « 2e à 4e place »
const ordinal = n => n === 1 ? "1re" : n + "e";
const place = ([a, b]) => a === b ? `${ordinal(a)} place` : `${ordinal(a)} ${b === a + 1 ? "ou" : "à"} ${ordinal(b)} place`;
// Fourchette d'un score : [« 28,5 », « 34,5 »], au demi-point comme la plupart des scores publiés, ou au dixième
// si elle fait moins d'un point de part et d'autre du score : arrondie au demi-point, elle serait trop déformée.
// part : 1 pour la marge à 95 %, MOITIE pour la fourchette « une fois sur deux ».
function fourchette(l, part = 1) {
  const demi = part * l.marge, pas = demi < 1 ? 10 : 2;
  return [Math.max(l.score - demi, 0), l.score + demi].map(x => nombre(Math.round(pas * x) / pas));
}

function afficherTextes({ fichier, sondages, retenus, instituts, photo, terrains, mouvements }) {
  const points = photo.flatMap(c => c.lignes);
  const listes = groupes(sondages, l => l.notice)
    .map(notice => ({ comparable: notice[0].comparable, liste: notice.map(l => l.id).sort().join() }));
  const part = lignes => Math.round(100 * lignes / fichier.length);
  const total = distincts(sondages, l => l.notice), gardes = distincts(retenus, l => l.notice);
  // l'exemple de « Lire un trait, pas à pas » : le premier candidat du graphique dans le sondage le plus récent
  const recent = terrains[0], exemple = photo.map(c => ligne(recent, c.candidat)).find(Boolean);
  const [bas95, haut95] = fourchette(exemple), [bas50, haut50] = fourchette(exemple, MOITIE);
  const proportion = pourcent => (pourcent / 100).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  const marge = Math.round(10 * exemple.marge) / 10;

  const valeurs = {
    dates: `du ${jjmm(dernier(terrains).date)} au ${jjmm(recent.date)}`,
    jours_photo: pluriel(jour(recent.date) - jour(dernier(terrains).date), "jour"),
    ex_candidat: exemple.candidat, ex_institut: recent.institut, ex_date: jjmm(recent.date),
    ex_score: nombre(exemple.score), ex_bas95: bas95, ex_haut95: haut95, ex_bas50: bas50, ex_haut50: haut50,
    // pour les explications mathématiques : le score et son complément en proportions (« 0,31 » et « 0,69 »), le
    // nombre estimé de suffrages exprimés, à la dizaine, et la marge en proportion (« 0,024 ») puis en points
    ex_f: proportion(exemple.score), ex_1f: proportion(100 - exemple.score),
    ex_n: nombre(10 * Math.round(PART_EXPRIMES * recent.echantillon / 10)),
    ex_m: proportion(exemple.marge), ex_marge: `${nombre(marge, 1)} point${marge < 2 ? "" : "s"}`,
    sondages: total, sondages_retenus: gardes, sondages_ecartes: total - gardes,
    lignes: fichier.length, sondages_fichier: distincts(fichier, l => l.notice), debut: jjmmaaaa(sondages[0].date),
    lignes_tour1: sondages.length, part_tour1: part(sondages.length),
    lignes_retenues: retenus.length, part_retenues: part(retenus.length),
    lignes_photo: points.length, part_photo: part(points.length), instituts_photo: terrains.length,
    lignes_mouvements: 2 * mouvements.length, part_mouvements: part(2 * mouvements.length),
    instituts_mouvements: distincts(mouvements, m => m.institut),
    listes_identiques: Math.max(...groupes(listes, l => l.liste).map(g => g.length)),
    listes_retenues: distincts(listes.filter(l => l.comparable), l => l.liste),
    instituts_ecartes: instituts.filter(i => !retenus.some(l => l.institut === i)).join(", ") || "aucun"
  };
  for (const e of document.querySelectorAll("[data-v]")) e.textContent = valeurs[e.dataset.v];

  // les dessins qui expliquent un trait prennent la couleur et la marque de l'institut de l'exemple
  const [couleur, forme] = style(recent.institut);
  $("ou").style.setProperty("--exemple", couleur);
  for (const point of $("ou").querySelectorAll(".cle .point")) point.setAttribute("d", FORMES[forme]);
}

// Schémas des explications mathématiques de « Lire un trait, pas à pas » : des échantillons simulés autour du
// score réel p, placé au milieu (x = 120). Leurs textes sont dans index.html. Les deux graines ont été choisies
// pour que les tirages tombent juste : un tas de points en cloche, et un seul intervalle sur vingt qui manque p.
const GRAINES_SCHEMAS = [34896, 115];
function dessinerSchemas() {
  const [aleaNuage, aleaIntervalles] = GRAINES_SCHEMAS.map(hasard), arrondi = x => Math.round(10 * x) / 10;
  const disque = (x, y, r) => `M${arrondi(x - r)} ${arrondi(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

  // 1. Cinquante échantillons, un point chacun, empilés par colonnes de 7 px
  const piles = new Map();
  $("nuage").setAttribute("d", Array.from({ length: 50 }, () => {
    const colonne = Math.round(40 * normale(aleaNuage) / 7), rang = piles.get(colonne) || 0;
    piles.set(colonne, rang + 1);
    return disque(120 + 7 * colonne, 41 - 6 * rang, 2.5);
  }).join(""));

  // 2. Vingt échantillons et leur intervalle à 95 %, long de 1,96 écart-type de chaque côté ; à part, celui qui manque p
  const tirages = Array.from({ length: 20 }, (_, i) => ({ z: normale(aleaIntervalles), y: 20 + 4.6 * i }));
  for (const [id, manque] of [["dedans", false], ["dehors", true]]) {
    const [lignes, points] = $(id).children, siens = tirages.filter(t => (Math.abs(t.z) > 1.96) === manque);
    lignes.setAttribute("d", siens.map(t => `M${arrondi(120 + 22 * (t.z - 1.96))} ${arrondi(t.y)}h${arrondi(44 * 1.96)}`).join(""));
    points.setAttribute("d", siens.map(t => disque(120 + 22 * t.z, t.y, 2)).join(""));
  }

  // 3. La loi normale : 1,96 écart-type mène du milieu au bout du trait fin (x = 24 et 216), 0,67 au bout du trait épais
  const cloche = x => arrondi(84 - 58 * Math.exp(-(((x - 120) * 1.96 / 96) ** 2) / 2));
  const courbe = (debut, fin) => { // de trois pixels en trois pixels
    const pas = Array.from({ length: Math.ceil((fin - debut) / 3) }, (_, i) => debut + 3 * i);
    return [...pas, fin].map(x => `${x} ${cloche(x)}`).join("L");
  };
  $("cloche").setAttribute("d", "M" + courbe(0, 240));
  $("aire95").setAttribute("d", `M24 84L${courbe(24, 216)}L216 84z`);
  $("aire50").setAttribute("d", `M87 84L${courbe(87, 153)}L153 84z`);
}

// « Qui bouge vraiment ? » : une ligne par candidat, une colonne par institut
function afficherMouvements({ instituts, mouvements }) {
  // « +13,5 ± 2,4 », en gras si l'écart dépasse la marge d'erreur, gris sinon
  const cellule = m => {
    if (!m) return el("td", {}, "–");
    return el("td", {}, el(Math.abs(m.ecart) > m.marge ? "strong" : "span", {}, signe(m.ecart), ...aligner(Math.abs(m.ecart))),
      el("small", {}, ` ± ${nombre(m.marge, 1)}`));
  };
  const colonnes = instituts.map(i => mouvements.find(m => m.institut === i)).filter(Boolean);
  const lignes = groupes(mouvements, m => m.candidat)
    .sort((a, b) => moyenne(b.map(m => m.ecart)) - moyenne(a.map(m => m.ecart)));

  $("mouvements").replaceChildren(
    // en tête de colonne, le nom de l'institut, puis ses deux dates en petit
    el("thead", {}, el("tr", {}, el("th", {}, "Candidat"),
      ...colonnes.map(c => el("th", {}, ...nomCourt(c.institut), " ", el("small", {}, `${jjmm(c.debut)} → ${jjmm(c.fin)}`))))),
    el("tbody", {}, ...lignes.map(ligne => el("tr", {}, el("th", { scope: "row" }, ligne[0].candidat),
      ...colonnes.map(c => cellule(ligne.find(m => m.institut === c.institut))))))
  );
}

// La phrase qui accompagne « Où en est-on ? » quand un institut est mis en avant : son sondage et les places qu'il
// permet d'attribuer
function phrase({ photo }, reference) {
  const siens = photo.map(c => ligne(reference, c.candidat)).filter(Boolean).sort((a, b) => b.score - a.score);
  const rang = l => place(places(reference).get(l.candidat));
  const classement = groupes(siens, rang).map(g => `${enumerer(g.map(l => nomDeFamille(l.candidat)))}, ${rang(g[0])}`);
  return [
    el("strong", {}, `${reference.institut}, ${jjmm(reference.date)}, ${nombre(reference.echantillon)} inscrits interrogés. `),
    `D'après ce sondage seul, parmi les ${reference.scores.length} candidats testés\u00a0: ${classement.join("\u00a0; ")}.`
  ];
}

// Graphiques -----------------------------------------------------------------------

const REGLAGES = { locale: "fr", displayModeBar: false };
const miseEnPage = (xaxis, yaxis) => ({
  xaxis: { automargin: true, zeroline: false, gridcolor: "#e7e7e7", ...xaxis },
  yaxis: { automargin: true, zeroline: false, gridcolor: "#e7e7e7", ...yaxis },
  showlegend: false, // des puces ou des cases à cocher, au-dessus du graphique, tiennent lieu de légende
  hovermode: "closest",
  margin: { l: 0, r: 0, t: 16, b: 10 }
});

// Un graphique suit sa zone : dessiné quand son onglet s'ouvre, ajusté quand la page change de largeur
// (ou redessiné, si son contenu dépend de la largeur)
function suivre(zone, dessiner, ajuster = () => Plotly.relayout(zone, { width: zone.offsetWidth, height: zone.offsetHeight })) {
  let largeur = 0;
  new ResizeObserver(() => {
    if (!zone.offsetWidth || zone.offsetWidth === largeur) return; // onglet fermé, ou largeur inchangée
    largeur = zone.offsetWidth;
    zone.data ? ajuster() : dessiner();
  }).observe(zone);
}

// Des traits horizontaux centrés sur les scores, longs d'une part de leur marge à 95 %
function traits(points, color, part, width, opacity) {
  return {
    x: points.flatMap(p => [Math.max(p.l.score - part * p.l.marge, 0), p.l.score + part * p.l.marge, null]),
    y: points.flatMap(p => [p.y, p.y, null]),
    type: "scatter", mode: "lines", line: { color, width }, opacity, hoverinfo: "skip"
  };
}

// Bulle d'un point : le score, son sondage et ses deux fourchettes. Des lignes courtes : sur un téléphone, une
// bulle plus large que le graphique serait coupée.
function bulle(l, terrain) {
  return [
    `<b>${l.candidat}\u00a0: ${nombre(l.score)}\u00a0%</b>`,
    `Sondage ${terrain.institut} du ${jjmm(terrain.date)}`,
    `19 fois sur 20\u00a0: entre ${fourchette(l).join(" et ")}\u00a0%`,
    `Une fois sur deux\u00a0: entre ${fourchette(l, MOITIE).join(" et ")}\u00a0%`,
    `${nombre(terrain.echantillon)} inscrits interrogés`
  ].join("<br>");
}

// « Où en est-on ? ». reference : le sondage de l'institut mis en avant, s'il y en a un. Ses scores s'écrivent ;
// ceux des autres instituts passent en gris.
function dessinerPhoto({ photo, terrains }, reference) {
  const zone = $("photo"), serre = zone.offsetWidth < 520;
  // dans la ligne d'un candidat, un cran par sondage, du plus récent au plus ancien, et deux crans vides entre deux candidats
  const points = photo.flatMap((c, i) => c.lignes.map(l => {
    const k = terrains.findIndex(t => t.institut === l.institut);
    return {
      l, terrain: terrains[k], y: i + 1 + (k - (terrains.length - 1) / 2) / (terrains.length + 2),
      etat: !reference ? "normal" : terrains[k] === reference ? "choisi" : "efface"
    };
  }));

  // les points effacés d'abord, pour que les autres restent au-dessus ; pour chaque sondage, le trait fin, le trait épais, puis les points
  const traces = ["efface", "normal", "choisi"].flatMap(etat => terrains.flatMap(terrain => {
    const siens = points.filter(p => p.etat === etat && p.terrain === terrain);
    if (!siens.length) return [];
    const [teinte, symbol] = style(terrain.institut), color = etat === "efface" ? EFFACE : teinte;
    return [traits(siens, color, 1, 1.5, 1), traits(siens, color, MOITIE, 6, 0.45), {
      x: siens.map(p => p.l.score), y: siens.map(p => p.y), type: "scatter", mode: "markers", name: terrain.institut,
      marker: { color, symbol, size: etat === "choisi" ? 11 : 9, line: { color: "white", width: 1 } },
      // la bulle garde la couleur de l'institut, même quand son point est passé en gris
      text: siens.map(p => bulle(p.l, terrain)), hovertemplate: "%{text}<extra></extra>",
      hoverlabel: { bgcolor: teinte, align: "left" }
    }];
  }));

  // les scores de l'institut mis en avant, écrits au bout de chaque trait, du côté où il y a de la place
  const fin = Math.max(...points.map(p => p.l.score + p.l.marge));
  const annotations = points.filter(p => p.etat === "choisi").map(({ l, y }) => {
    const droite = l.score + l.marge < 0.6 * fin;
    return {
      x: droite ? l.score + l.marge : Math.max(l.score - l.marge, 0), y, xanchor: droite ? "left" : "right", xshift: droite ? 8 : -8,
      text: `<b>${nombre(l.score)}\u00a0%</b>` + (serre ? "" : `  <span style="color:${GRIS}">${fourchette(l).join(" à ")}</span>`),
      showarrow: false, font: { size: 12, color: ENCRE }, bgcolor: "rgba(255,255,255,0.85)", borderpad: 1
    };
  });

  // Plotly garde la taille de son premier dessin : on lui donne à chaque fois celle de la zone
  Plotly.react(zone, traces, {
    ...miseEnPage(
      { ticksuffix: " %", range: [0, fin + 1], fixedrange: true }, // la même échelle, qu'un institut soit mis en avant ou non
      { range: [photo.length + 0.5, 0.5], fixedrange: true, showgrid: false,
        tickvals: photo.map((c, i) => i + 1), ticktext: photo.map(c => c.candidat.replace(" ", "<br>")) }
    ),
    annotations, width: zone.offsetWidth, height: zone.offsetHeight
  }, REGLAGES);
}

// Mois abrégés, pour l'axe du temps d'« Évolution »
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
// Une couleur d'institut assombrie jusqu'à se lire en texte sur fond blanc (contraste d'au moins 4,5, le seuil
// d'usage) : telles quelles, les plus claires se liraient mal
function foncer(couleur) {
  let rvb = [1, 3, 5].map(i => parseInt(couleur.slice(i, i + 2), 16));
  const clarte = () => rvb.map(c => c / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((somme, c, i) => somme + [0.2126, 0.7152, 0.0722][i] * c, 0);
  while (1.05 / (clarte() + 0.05) < 4.5) rvb = rvb.map(c => 0.95 * c);
  return `rgb(${rvb.map(Math.round).join(",")})`;
}
// Largeur en pixels d'un texte gras, mesurée dans la police de la page
const toile = document.createElement("canvas").getContext("2d");
function largeurTexte(texte, taille) {
  toile.font = `bold ${taille}px "Open Sans", sans-serif`;
  return toile.measureText(texte).width;
}

// Écarte des étiquettes qui se chevaucheraient. hauteurs : leurs places voulues, en pixels. Rend leurs places, dans
// le même ordre, distantes d'au moins « ecart » et comprises entre « haut » et « bas ».
function ecarter(hauteurs, ecart, haut, bas) {
  const ordre = hauteurs.map((h, i) => i).sort((a, b) => hauteurs[a] - hauteurs[b]), y = ordre.map(i => hauteurs[i]);
  for (let tour = 0; tour < 100; tour++) { // deux voisines trop proches s'éloignent chacune de la moitié de ce qui manque
    for (let i = 1; i < y.length; i++) {
      const manque = ecart - (y[i] - y[i - 1]);
      if (manque > 0) [y[i - 1], y[i]] = [y[i - 1] - manque / 2, y[i] + manque / 2];
    }
  }
  y[0] = Math.max(y[0], haut);
  for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + ecart);
  y[y.length - 1] = Math.min(dernier(y), bas);
  for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] - ecart);
  return hauteurs.map((h, i) => y[ordre.indexOf(i)]);
}

// « Évolution » : le score d'un candidat, une ligne par institut choisi. La marge à 95 % est en bande ; au bout de
// chaque ligne, la marque de l'institut, puis à droite son nom et la fourchette de son dernier sondage.
function dessinerEvolution({ sondages, instituts }) {
  const zone = $("graphique"), candidat = $("candidat").value, constante = $("constante").checked;
  const choisis = [...$("instituts").querySelectorAll(":checked")].map(c => c.value);
  const series = choisis
    .map(institut => ({ institut, s: sondages.filter(l => l.candidat === candidat && l.institut === institut && (l.comparable || !constante)) }))
    .filter(({ s }) => s.length);
  const absents = choisis.filter(nom => !series.some(({ institut }) => institut === nom));

  Plotly.purge(zone);
  zone.textContent = series.length ? "" : "Aucun sondage à afficher\u00a0: choisissez un autre institut ou décochez la case.";
  // sous le graphique, les instituts cochés dont aucune ligne n'a pu être tracée
  $("absents").textContent = series.length && absents.length ? `Aucun sondage retenu chez ${enumerer(absents)}.` : "";
  if (!series.length) return;

  // les bandes d'abord, pour que les lignes restent au-dessus
  const bandes = series.map(({ institut, s }) => {
    const contour = [...s, ...[...s].reverse()]; // bord bas à l'aller, bord haut au retour
    const [r, v, b] = [1, 3, 5].map(i => parseInt(style(institut)[0].slice(i, i + 2), 16));
    return {
      x: contour.map(l => l.date),
      y: contour.map((l, i) => i < s.length ? Math.max(l.score - l.marge, 0) : l.score + l.marge),
      type: "scatter", mode: "lines", fill: "toself", fillcolor: `rgba(${r},${v},${b},0.16)`, line: { width: 0 },
      hoveron: "points", hoverinfo: "skip"
    };
  });
  const lignes = series.map(({ institut, s }) => {
    const [color, symbol] = style(institut), ultime = l => l === dernier(s);
    return {
      x: s.map(l => l.date), y: s.map(l => l.score), type: "scatter", mode: "lines+markers",
      name: institut, line: { color, width: 2.5 },
      // un petit point par sondage ; le dernier porte la marque de l'institut
      marker: {
        color, opacity: 1, symbol: s.map(l => ultime(l) ? symbol : "circle"), size: s.map(l => ultime(l) ? 10 : 5),
        line: { color: "white", width: s.map(l => ultime(l) ? 1 : 0) }
      },
      // un seul sondage : pas de bande possible, on trace la marge en barre verticale
      error_y: { array: s.map(l => l.marge), visible: s.length === 1, color, thickness: 1, width: 0 },
      customdata: s.map(l => l.marge), text: s.map(l => l.echantillon),
      hovertemplate: "<b>%{y:~g} % ± %{customdata:.1f}</b><br>%{x|%d/%m/%Y}<br>%{text:,} inscrits interrogés<extra>%{fullData.name}</extra>"
    };
  });

  // même période pour tous les candidats : du premier au dernier sondage, avec quatre jours de part et d'autre ;
  // un repère au premier de chaque mois
  const iso = date => date.toISOString().slice(0, 10);
  const [debut, fin] = [jour(sondages[0].date) - 4, jour(dernier(sondages).date) + 4].map(j => new Date(j * 864e5));
  const mois = [];
  for (let d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), 1)); d <= fin; d.setUTCMonth(d.getUTCMonth() + 1)) {
    if (d >= debut) mois.push(new Date(d));
  }

  // échelle verticale serrée sur les bandes du candidat, et marges fixes : on sait ainsi combien de pixels vaut un point de score
  const tous = series.flatMap(({ s }) => s);
  const bas = Math.min(...tous.map(l => l.score - l.marge)), haut = Math.max(...tous.map(l => l.score + l.marge));
  const jeu = Math.max(0.08 * (haut - bas), 0.5), echelle = [Math.max(bas - jeu, 0), haut + jeu];
  const serre = zone.offsetWidth < 520, taille = serre ? 12 : 13;
  const margin = { l: 0, r: 0, t: 16, b: 36 };
  const hauteur = zone.offsetHeight - margin.t - margin.b, pixels = hauteur / (echelle[1] - echelle[0]);
  // peu de lignes horizontales : de deux à cinq, trois si possible. Chacune a sa valeur écrite au-dessus d'elle, à
  // gauche, ce qui demande 20 pixels sous le haut du graphique.
  const lignesAuPas = pas => {
    const valeurs = [];
    for (let k = Math.ceil(echelle[0] / pas - 1e-9); k * pas <= echelle[1] - 20 / pixels; k++) valeurs.push(Math.round(10 * k * pas) / 10 + 0); // + 0 : jamais de « -0 »
    return valeurs;
  };
  const reperes = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].map(lignesAuPas).filter(v => v.length >= 2 && v.length <= 5)
    .sort((a, b) => Math.abs(a.length - 3) - Math.abs(b.length - 3) || a.length - b.length)[0];

  // à droite, le nom de chaque institut et la fourchette de son dernier sondage, écartés les uns des autres s'il le faut ;
  // un pointillé mène du bout de la ligne à son étiquette
  const nom = institut => serre ? nomCourt(institut)[0] : institut;
  const etiquettes = series.map(({ institut, s }) => ({
    institut, l: dernier(s), nom: nom(institut), fourchette: fourchette(dernier(s)).join("\u00a0% – ") + "\u00a0%"
  }));
  // leur colonne garde la même largeur quels que soient les instituts cochés, celle du plus long nom ou de la plus
  // longue fourchette : le tracé ne change pas de largeur quand on coche une case
  margin.r = Math.ceil(Math.max(...[...instituts.map(nom), "88,5\u00a0% – 88,5\u00a0%"].map(texte => largeurTexte(texte, taille)))) + 18;
  const places = ecarter(etiquettes.map(e => (echelle[1] - e.l.score) * pixels), 2.6 * taille + 6, 1.3 * taille, hauteur - 1.3 * taille)
    .map(y => echelle[1] - y / pixels);

  Plotly.newPlot(zone, [...bandes, ...lignes], {
    ...miseEnPage(
      {
        range: [debut, fin].map(iso), fixedrange: true, automargin: false, showgrid: false, showline: true, linecolor: ENCRE,
        ticks: "outside", ticklen: 5, tickcolor: ENCRE, tickfont: { color: ENCRE },
        tickvals: mois.map(iso), ticktext: mois.map(d => MOIS[d.getUTCMonth()])
      },
      { range: echelle, fixedrange: true, automargin: false, tickvals: reperes, showticklabels: false }
    ),
    margin,
    annotations: [
      ...reperes.map(v => ({
        xref: "paper", x: 0, xanchor: "left", y: v, yanchor: "bottom", showarrow: false,
        text: `${nombre(v)}\u00a0%`, font: { size: 12, color: GRIS }
      })),
      ...etiquettes.map((e, k) => ({
        xref: "paper", x: 1, xanchor: "left", xshift: 10, y: places[k], yanchor: "middle", align: "left", showarrow: false,
        text: `<b>${e.nom}<br>${e.fourchette}</b>`, font: { size: taille, color: foncer(style(e.institut)[0]) }
      }))
    ],
    shapes: etiquettes.map((e, k) => ({
      type: "line", layer: "below", x0: e.l.date, y0: e.l.score, x1: iso(fin), y1: places[k],
      line: { color: style(e.institut)[0], width: 1, dash: "dot" }
    })),
    width: zone.offsetWidth, height: zone.offsetHeight
  }, REGLAGES);
}

// La marque d'un institut : sa forme, dans sa couleur. plus : précédée du « + » qui la remplace dans une case décochée.
const FORMES = {
  circle: "M5 0A5 5 0 1 1-5 0 5 5 0 1 1 5 0z", square: "M-5-5H5V5H-5z", diamond: "M6.5 0 0 6.5-6.5 0 0-6.5z",
  "triangle-up": "M-5.8 2.5H5.8L0-5z", "triangle-down": "M-5.8-2.5H5.8L0 5z", cross: "M6 2H2V6H-2V2H-6V-2H-2V-6H2V-2H6z",
  x: "M0 2.8l2.8 2.8 2.8-2.8L2.8 0l2.8-2.8-2.8-2.8L0-2.8l-2.8-2.8-2.8 2.8L-2.8 0l-2.8 2.8 2.8 2.8z",
  star: "M1.6-2.2H6.7L2.5.8 4.1 5.7 0 2.7-4.1 5.7-2.5.8-6.7-2.2H-1.6L0-7z"
};
function marque(institut, plus) {
  const [couleur, forme] = style(institut), modele = document.createElement("template");
  modele.innerHTML = `<svg viewBox="-7 -7 14 14" aria-hidden="true">${plus ? '<path class="plus" d="M0-4v8M-4 0h8" stroke="currentColor"/>' : ""}
    <path class="marque" d="${FORMES[forme]}" fill="${couleur}"/></svg>`;
  return modele.content;
}

// Réglages de « Où en est-on ? » : une puce par sondage, du plus récent au plus ancien, qui tient lieu de légende.
// Une puce, ou un point du graphique, met un institut en avant. Rend de quoi dessiner le graphique.
function preparerPhoto(donnees) {
  const zone = $("photo"), puces = $("avant");
  puces.append(
    el("label", {}, el("input", { type: "radio", name: "avant", value: "", checked: true }), el("span", {}, "Tous")),
    ...donnees.terrains.map(t => el("label", {}, el("input", { type: "radio", name: "avant", value: t.institut }),
      marque(t.institut), el("span", {}, t.institut), el("small", {}, jjmm(t.date)))));
  zone.style.height = 86 + 14 * donnees.photo.flatMap(c => c.lignes).length + "px";

  const [tous, ...cases] = puces.querySelectorAll("input");
  const reference = () => donnees.terrains.find(t => t.institut === (cases.find(c => c.checked) || tous).value);
  const dessiner = () => {
    const premier = !zone.data;
    dessinerPhoto(donnees, reference());
    // un clic sur un point met son institut en avant ; un second clic revient à tous les instituts
    if (premier) {
      zone.on("plotly_click", e => {
        const puce = cases.find(c => c.value === e.points[0].data.name);
        (puce.checked ? tous : puce).click();
      });
    }
  };
  puces.addEventListener("change", () => {
    // la phrase de l'institut mis en avant remplace l'invitation à en choisir un (style.css : .avant)
    $("ou").classList.toggle("avant", Boolean(reference()));
    $("phrase").replaceChildren(...(reference() ? phrase(donnees, reference()) : []));
    if (zone.data) dessiner();
  });
  return dessiner;
}

// Réglages de l'onglet Évolution : une liste de candidats, et une case par institut, quatre au plus. La marque
// de l'institut tient lieu de coche et de légende ; un « + » la remplace tant qu'il n'est pas choisi.
function preparerEvolution(donnees) {
  $("candidat").append(...donnees.candidats.map(nom => el("option", {}, nom)));
  const cases = donnees.instituts.map((nom, i) => el("input", { type: "checkbox", value: nom, checked: i < 3 }));
  $("instituts").append(...cases.map(c => el("label", {}, c, marque(c.value, true), c.value)));

  $("evolution").addEventListener("change", () => {
    const complet = cases.filter(c => c.checked).length === 4;
    for (const c of cases) c.disabled = complet && !c.checked;
    dessinerEvolution(donnees);
  });
}

// Page -------------------------------------------------------------------------------

// Onglets, au clic ou avec les flèches du clavier
const onglets = [...document.querySelectorAll("[role=tab]")];
function ouvrir(choisi) {
  for (const onglet of onglets) {
    onglet.setAttribute("aria-selected", onglet === choisi);
    onglet.tabIndex = onglet === choisi ? 0 : -1;
    $(onglet.getAttribute("aria-controls")).hidden = onglet !== choisi;
  }
}
onglets.forEach((onglet, i) => {
  onglet.onclick = () => ouvrir(onglet);
  onglet.onkeydown = e => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!pas) return;
    const voisin = onglets[(i + pas + onglets.length) % onglets.length];
    voisin.focus();
    ouvrir(voisin);
  };
});

// Les graphiques attendent Plotly, chargé après ce fichier, et la police de la page : ils calculent leurs
// marges en mesurant leurs textes (trois secondes au plus, une police de secours fait alors l'affaire)
const plotly = new Promise(suite => addEventListener("DOMContentLoaded", suite));
const police = Promise.race([document.fonts.load('12px "Open Sans"'), new Promise(suite => setTimeout(suite, 3000))]).catch(() => {});

charger().then(async donnees => {
  $("panne").hidden = Boolean(donnees);
  if (!donnees) return;
  afficherTextes(donnees);
  dessinerSchemas();
  afficherMouvements(donnees);
  const dessinerPremier = preparerPhoto(donnees);
  preparerEvolution(donnees);

  await Promise.all([plotly, police]);
  suivre($("photo"), dessinerPremier, dessinerPremier);
  const dessinerSecond = () => dessinerEvolution(donnees);
  suivre($("graphique"), dessinerSecond, dessinerSecond);
});

// Journal des visites : GitHub n'en tient pas, GoatCounter les compte sans cookie.
// La page le dit à ses visiteurs et leur permet de s'en exclure.
if (COMPTEUR) {
  // le compteur ignore le navigateur qui porte la marque « skipgc » : le lien la pose ou la retire
  const lien = $("exclusion");
  const exclu = () => localStorage.getItem("skipgc") === "t";
  const dire = () => lien.textContent = exclu() ? "Mes visites ne sont plus comptées (annuler)" : "Ne pas compter mes visites";
  lien.onclick = () => {
    exclu() ? localStorage.removeItem("skipgc") : localStorage.setItem("skipgc", "t");
    dire();
    return false;
  };
  dire();
  $("compteur").hidden = false;

  // version figée du compteur : le navigateur la refuse si son contenu change
  const script = el("script", {
    src: "https://gc.zgo.at/count.v5.js", crossOrigin: "anonymous",
    integrity: "sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ"
  });
  script.dataset.goatcounter = `https://${COMPTEUR}.goatcounter.com/count`;
  document.head.append(script);
}
