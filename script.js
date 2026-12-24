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

  return { fichier, sondages, retenus, candidats, instituts, photo, mouvements };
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

function afficherTextes({ fichier, sondages, retenus, instituts, photo, mouvements }) {
  const points = photo.flatMap(c => c.lignes);
  const dates = points.map(l => l.date).sort();
  const listes = groupes(sondages, l => l.notice)
    .map(notice => ({ comparable: notice[0].comparable, liste: notice.map(l => l.id).sort().join() }));
  const part = lignes => Math.round(100 * lignes / fichier.length);
  const total = distincts(sondages, l => l.notice), gardes = distincts(retenus, l => l.notice);

  const valeurs = {
    dates: `du ${jjmm(dates[0])} au ${jjmm(dernier(dates))}`,
    sondages: total, sondages_retenus: gardes, sondages_ecartes: total - gardes,
    lignes: fichier.length, sondages_fichier: distincts(fichier, l => l.notice), debut: jjmmaaaa(sondages[0].date),
    lignes_tour1: sondages.length, part_tour1: part(sondages.length),
    lignes_retenues: retenus.length, part_retenues: part(retenus.length),
    lignes_photo: points.length, part_photo: part(points.length), instituts_photo: distincts(points, l => l.institut),
    lignes_mouvements: 2 * mouvements.length, part_mouvements: part(2 * mouvements.length),
    instituts_mouvements: distincts(mouvements, m => m.institut),
    listes_identiques: Math.max(...groupes(listes, l => l.liste).map(g => g.length)),
    listes_retenues: distincts(listes.filter(l => l.comparable), l => l.liste),
    instituts_ecartes: instituts.filter(i => !retenus.some(l => l.institut === i)).join(", ") || "aucun"
  };
  for (const e of document.querySelectorAll("[data-v]")) e.textContent = valeurs[e.dataset.v];

  const derniers = instituts.map(i => points.find(l => l.institut === i)).filter(Boolean);
  $("terrains").append(...derniers.map(l => el("tr", {},
    el("td", {}, l.institut), el("td", {}, jjmm(l.date)), el("td", {}, nombre(l.echantillon)))));
}

function afficherMouvements({ instituts, mouvements }) {
  // « +13,5 ± 2,4 », en gras si l'écart dépasse la marge d'erreur, gris sinon
  const cellule = m => {
    if (!m) return el("td", {}, "–");
    const signe = m.ecart > 0 ? "+" : m.ecart < 0 ? "−" : "";
    return el("td", {}, el(Math.abs(m.ecart) > m.marge ? "strong" : "span", {}, signe, ...aligner(Math.abs(m.ecart))),
      el("small", {}, ` ± ${nombre(m.marge, 1)}`));
  };
  const colonnes = instituts.map(i => mouvements.find(m => m.institut === i)).filter(Boolean);
  const lignes = groupes(mouvements, m => m.candidat)
    .sort((a, b) => moyenne(b.map(m => m.ecart)) - moyenne(a.map(m => m.ecart)));

  $("mouvements").replaceChildren(
    el("thead", {}, el("tr", {}, el("th", {}, "Candidat"),
      ...colonnes.map(c => el("th", {}, ...nomCourt(c.institut), " ", el("small", {}, `${jjmm(c.debut)} → ${jjmm(c.fin)}`))))),
    el("tbody", {}, ...lignes.map(ligne => el("tr", {}, el("th", { scope: "row" }, ligne[0].candidat),
      ...colonnes.map(c => cellule(ligne.find(m => m.institut === c.institut))))))
  );
}

// Graphiques -----------------------------------------------------------------------

const REGLAGES = { locale: "fr", displayModeBar: false };
const miseEnPage = (xaxis, yaxis) => ({
  xaxis: { automargin: true, zeroline: false, gridcolor: "#e7e7e7", ...xaxis },
  yaxis: { automargin: true, zeroline: false, gridcolor: "#e7e7e7", ...yaxis },
  legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" },
  hovermode: "closest",
  margin: { l: 0, r: 0, t: 40, b: 10 }
});

// Un graphique suit sa zone : dessiné quand son onglet s'ouvre, ajusté quand la page change de largeur
function suivre(zone, dessiner) {
  let largeur = 0;
  new ResizeObserver(() => {
    if (!zone.offsetWidth || zone.offsetWidth === largeur) return; // onglet fermé, ou largeur inchangée
    largeur = zone.offsetWidth;
    zone.data ? Plotly.relayout(zone, { width: largeur, height: zone.offsetHeight }) : dessiner();
  }).observe(zone);
}

function dessinerPhoto({ instituts, photo }) {
  const points = photo.flatMap((c, i) => c.lignes.map(l => ({ ...l, ligne: i + 1 })));
  const presents = instituts.filter(i => points.some(l => l.institut === i));
  // dans la ligne d'un candidat, un cran par institut, et deux crans vides entre deux candidats
  const hauteur = l => l.ligne + (presents.indexOf(l.institut) - (presents.length - 1) / 2) / (presents.length + 2);

  Plotly.newPlot("photo", presents.map(institut => {
    const s = points.filter(l => l.institut === institut), [color, symbol] = style(institut);
    return {
      x: s.map(l => l.score), y: s.map(hauteur), type: "scatter", mode: "markers", name: institut,
      marker: { color, symbol, size: 9, line: { color: "white", width: 1 } },
      error_x: { array: s.map(l => l.marge), color, thickness: 2, width: 0 },
      customdata: s.map(l => l.marge),
      text: s.map(l => `${jjmmaaaa(l.date)}<br>${nombre(l.echantillon)} inscrits interrogés`),
      hovertemplate: "<b>%{x:~g} % ± %{customdata:.1f}</b><br>%{text}<extra>%{fullData.name}</extra>"
    };
  }), miseEnPage(
    { ticksuffix: " %", rangemode: "tozero", fixedrange: true },
    { range: [photo.length + 0.5, 0.5], fixedrange: true, showgrid: false,
      tickvals: photo.map((c, i) => i + 1), ticktext: photo.map(c => c.candidat.replace(" ", "<br>")) }
  ), REGLAGES);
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
  Plotly.newPlot(zone, [...tunnels, ...courbes], {
    ...miseEnPage(
      { range: bornes, showgrid: false, ...(absents.length && { title: "Aucun sondage retenu chez " + absents.join(", ") }) },
      { ticksuffix: " %", rangemode: "nonnegative" }
    ),
    showlegend: false, // les cases à cocher, juste au-dessus, tiennent lieu de légende
    margin: { l: 0, r: 0, t: 16, b: 10 }
  }, REGLAGES);
}

// Réglages de l'onglet Évolution : une liste de candidats, et une case par institut, quatre au plus. La marque
// de l'institut tient lieu de coche et de légende ; un « + » la remplace tant qu'il n'est pas choisi.
const FORMES = {
  circle: "M5 0A5 5 0 1 1-5 0 5 5 0 1 1 5 0z", square: "M-5-5H5V5H-5z", diamond: "M6.5 0 0 6.5-6.5 0 0-6.5z",
  "triangle-up": "M-5.8 2.5H5.8L0-5z", "triangle-down": "M-5.8-2.5H5.8L0 5z", cross: "M6 2H2V6H-2V2H-6V-2H-2V-6H2V-2H6z",
  x: "M0 2.8l2.8 2.8 2.8-2.8L2.8 0l2.8-2.8-2.8-2.8L0-2.8l-2.8-2.8-2.8 2.8L-2.8 0l-2.8 2.8 2.8 2.8z",
  star: "M1.6-2.2H6.7L2.5.8 4.1 5.7 0 2.7-4.1 5.7-2.5.8-6.7-2.2H-1.6L0-7z"
};
function marque(institut) {
  const [couleur, forme] = style(institut), modele = document.createElement("template");
  modele.innerHTML = `<svg viewBox="-7 -7 14 14" aria-hidden="true"><path class="plus" d="M0-4v8M-4 0h8" stroke="currentColor"/>
    <path class="marque" d="${FORMES[forme]}" fill="${couleur}"/></svg>`;
  return modele.content;
}
function preparerEvolution(donnees) {
  $("candidat").append(...donnees.candidats.map(nom => el("option", {}, nom)));
  const cases = donnees.instituts.map((nom, i) => el("input", { type: "checkbox", value: nom, checked: i < 3 }));
  $("instituts").append(...cases.map(c => el("label", {}, c, marque(c.value), c.value)));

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
  afficherMouvements(donnees);
  preparerEvolution(donnees);
  $("photo").style.height = 110 + 14 * donnees.photo.flatMap(c => c.lignes).length + "px";

  await Promise.all([plotly, police]);
  suivre($("photo"), () => dessinerPhoto(donnees));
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
