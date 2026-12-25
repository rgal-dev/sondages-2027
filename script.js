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
const COMPTEUR = "";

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
// Entre deux instituts, les échantillons sont indépendants : la marge de l'écart entre deux scores est la
// racine de la somme des carrés de leurs marges
const margeEntre = (a, b) => Math.hypot(a.marge, b.marge);
const differe = (a, b) => Boolean(a && b) && Math.abs(a.score - b.score) > margeEntre(a, b);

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

// Textes et tableaux --------------------------------------------------------------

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

  const valeurs = {
    dates: `du ${jjmm(dernier(terrains).date)} au ${jjmm(recent.date)}`,
    jours_photo: pluriel(jour(recent.date) - jour(dernier(terrains).date), "jour"),
    ex_candidat: exemple.candidat, ex_institut: recent.institut, ex_date: jjmm(recent.date),
    ex_score: nombre(exemple.score), ex_echantillon: nombre(recent.echantillon),
    ex_bas95: bas95, ex_haut95: haut95, ex_bas50: bas50, ex_haut50: haut50,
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

// En-têtes d'un tableau à une colonne par institut : son nom, puis une précision en petit
const enTete = (...colonnes) => el("thead", {}, el("tr", {}, el("th", {}, "Candidat"), ...colonnes.map(c => el("th", {}, ...c))));

// « Où en est-on ? » en chiffres : chaque score, sa fourchette 19 fois sur 20, et la taille de chaque sondage
function afficherValeurs({ photo, terrains }) {
  $("valeurs").replaceChildren(
    enTete(...terrains.map(t => {
      // la marque de l'institut ne quitte pas le premier mot de son nom quand celui-ci passe à la ligne
      const [debut, fin] = nomCourt(t.institut), espace = (debut + " ").indexOf(" ");
      return [el("span", { className: "soude" }, marque(t.institut), debut.slice(0, espace)), debut.slice(espace), fin, " ", el("small", {}, jjmm(t.date))];
    })),
    el("tbody", {},
      ...photo.map(c => el("tr", {}, el("th", { scope: "row" }, c.candidat), ...terrains.map(t => {
        const l = ligne(t, c.candidat);
        return l ? el("td", {}, ...aligner(l.score), el("small", {}, fourchette(l).join(" à "))) : el("td", {}, "–");
      }))),
      el("tr", {}, el("th", { scope: "row" }, "Inscrits interrogés"), ...terrains.map(t => el("td", {}, nombre(t.echantillon)))))
  );
}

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
    enTete(...colonnes.map(c => [...nomCourt(c.institut), " ", el("small", {}, `${jjmm(c.debut)} → ${jjmm(c.fin)}`)])),
    el("tbody", {}, ...lignes.map(ligne => el("tr", {}, el("th", { scope: "row" }, ligne[0].candidat),
      ...colonnes.map(c => cellule(ligne.find(m => m.institut === c.institut))))))
  );
}

// La phrase qui accompagne « Où en est-on ? » quand un institut est mis en avant : son sondage, les places qu'il
// permet d'attribuer, et le nombre de scores des autres instituts qui s'écartent des siens
function phrase({ photo, terrains }, reference) {
  const siens = photo.map(c => ligne(reference, c.candidat)).filter(Boolean).sort((a, b) => b.score - a.score);
  const rang = l => place(places(reference).get(l.candidat));
  const classement = groupes(siens, rang).map(g => `${enumerer(g.map(l => nomDeFamille(l.candidat)))}, ${rang(g[0])}`);
  const autres = terrains.filter(t => t !== reference).flatMap(t => siens.map(l => [l, ligne(t, l.candidat)])).filter(([, autre]) => autre);
  const ecarts = autres.filter(([l, autre]) => differe(l, autre)).length;
  return [
    el("strong", {}, `${reference.institut}, ${jjmm(reference.date)}, ${nombre(reference.echantillon)} inscrits interrogés. `),
    `D'après ce sondage seul, parmi les ${reference.scores.length} candidats testés\u00a0: ${classement.join("\u00a0; ")}.`, el("br"),
    el("span", { className: "gris" }, "Chez les autres instituts, " + (
      ecarts > 1 ? `restent en couleur les ${ecarts} scores sur ${autres.length} qui s'écartent des siens au-delà de la marge d'erreur.`
      : ecarts ? `reste en couleur le seul score sur ${autres.length} qui s'écarte du sien au-delà de la marge d'erreur.`
      : `aucun des ${autres.length} scores ne s'écarte des siens au-delà de la marge d'erreur.`))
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

// Bulle d'un point : le score, son sondage, ses deux fourchettes et, s'il y a lieu, l'écart avec l'institut mis
// en avant. Des lignes courtes : sur un téléphone, une bulle plus large que le graphique serait coupée.
function bulle(l, terrain, reference) {
  const autre = reference && reference !== terrain && ligne(reference, l.candidat);
  const ecart = autre && l.score - autre.score;
  return [
    `<b>${l.candidat}\u00a0: ${nombre(l.score)}\u00a0%</b>`,
    `Sondage ${terrain.institut} du ${jjmm(terrain.date)}`,
    `19 fois sur 20\u00a0: entre ${fourchette(l).join(" et ")}\u00a0%`,
    `Une fois sur deux\u00a0: entre ${fourchette(l, MOITIE).join(" et ")}\u00a0%`,
    `${nombre(terrain.echantillon)} inscrits interrogés`,
    ...(autre ? [
      `Écart avec ${reference.institut}\u00a0:`,
      `${signe(ecart)}${pluriel(ecart, "point")}, ${differe(l, autre) ? "<b>au-delà de la marge</b>" : "dans la marge"} (± ${nombre(margeEntre(l, autre), 1)})`
    ] : [])
  ].join("<br>");
}

// « Où en est-on ? ». reference : le sondage de l'institut mis en avant, s'il y en a un. Ses scores s'écrivent ;
// ceux des autres instituts passent en gris, sauf s'ils s'écartent des siens au-delà de la marge.
function dessinerPhoto({ photo, terrains }, reference) {
  const zone = $("photo"), serre = zone.offsetWidth < 520;
  // dans la ligne d'un candidat, un cran par sondage, du plus récent au plus ancien, et deux crans vides entre deux candidats
  const points = photo.flatMap((c, i) => c.lignes.map(l => {
    const k = terrains.findIndex(t => t.institut === l.institut);
    return {
      l, terrain: terrains[k], y: i + 1 + (k - (terrains.length - 1) / 2) / (terrains.length + 2),
      etat: !reference ? "normal" : terrains[k] === reference ? "choisi" : differe(l, ligne(reference, l.candidat)) ? "different" : "efface"
    };
  }));

  // les points effacés d'abord, pour que les autres restent au-dessus ; pour chaque sondage, le trait fin, le trait épais, puis les points
  const traces = ["efface", "normal", "different", "choisi"].flatMap(etat => terrains.flatMap(terrain => {
    const siens = points.filter(p => p.etat === etat && p.terrain === terrain);
    if (!siens.length) return [];
    const [teinte, symbol] = style(terrain.institut), color = etat === "efface" ? EFFACE : teinte;
    return [traits(siens, color, 1, 1.5, 1), traits(siens, color, MOITIE, 6, 0.45), {
      x: siens.map(p => p.l.score), y: siens.map(p => p.y), type: "scatter", mode: "markers", name: terrain.institut,
      marker: { color, symbol, size: etat === "choisi" ? 11 : 9, line: { color: "white", width: 1 } },
      // la bulle garde la couleur de l'institut, même quand son point est passé en gris
      text: siens.map(p => bulle(p.l, terrain, reference)), hovertemplate: "%{text}<extra></extra>",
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

function dessinerEvolution({ sondages }) {
  const zone = $("graphique"), candidat = $("candidat").value, constante = $("constante").checked;
  const choisis = [...$("instituts").querySelectorAll(":checked")].map(c => c.value);
  const series = choisis
    .map(institut => ({ institut, s: sondages.filter(l => l.candidat === candidat && l.institut === institut && (l.comparable || !constante)) }))
    .filter(({ s }) => s.length);
  const absents = choisis.filter(nom => !series.some(({ institut }) => institut === nom));

  Plotly.purge(zone);
  zone.textContent = series.length ? "" : "Aucun sondage à afficher\u00a0: choisissez un autre institut ou décochez la case.";
  if (!series.length) return;

  // les tunnels d'abord, pour que les courbes restent au-dessus
  const tunnels = series.map(({ institut, s }) => {
    const contour = [...s, ...[...s].reverse()]; // bord bas à l'aller, bord haut au retour
    const [r, v, b] = [1, 3, 5].map(i => parseInt(style(institut)[0].slice(i, i + 2), 16));
    return {
      x: contour.map(l => l.date),
      y: contour.map((l, i) => i < s.length ? Math.max(l.score - l.marge, 0) : l.score + l.marge),
      type: "scatter", mode: "lines", fill: "toself", fillcolor: `rgba(${r},${v},${b},0.12)`, line: { width: 0 },
      hoveron: "points", hoverinfo: "skip"
    };
  });
  const courbes = series.map(({ institut, s }) => {
    const [color, symbol] = style(institut);
    return {
      x: s.map(l => l.date), y: s.map(l => l.score), type: "scatter", mode: "lines+markers",
      name: institut, line: { color, width: 2 },
      marker: { color, symbol, size: 11, line: { color: "white", width: 1 } },
      // un seul sondage : pas de tunnel possible, on trace la marge en barre verticale
      error_y: { array: s.map(l => l.marge), visible: s.length === 1, color, thickness: 1, width: 0 },
      customdata: s.map(l => l.marge), text: s.map(l => l.echantillon),
      hovertemplate: "<b>%{y:~g} % ± %{customdata:.1f}</b><br>%{x|%d/%m/%Y}<br>%{text:,} inscrits interrogés<extra>%{fullData.name}</extra>"
    };
  });

  // même période pour tous les candidats : du premier au dernier sondage, avec quatre jours de part et d'autre
  const bornes = [jour(sondages[0].date) - 4, jour(dernier(sondages).date) + 4].map(j => new Date(j * 864e5).toISOString().slice(0, 10));
  Plotly.newPlot(zone, [...tunnels, ...courbes], miseEnPage(
    { range: bornes, showgrid: false, ...(absents.length && { title: "Aucun sondage retenu chez " + absents.join(", ") }) },
    { ticksuffix: " %", rangemode: "nonnegative" }
  ), REGLAGES);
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
  afficherValeurs(donnees);
  afficherMouvements(donnees);
  const dessinerPremier = preparerPhoto(donnees);
  preparerEvolution(donnees);

  await Promise.all([plotly, police]);
  suivre($("photo"), dessinerPremier, dessinerPremier);
  suivre($("graphique"), () => dessinerEvolution(donnees));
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
