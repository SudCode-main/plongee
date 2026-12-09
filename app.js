// Plongée : jeu de révision. Niveaux courts, sans écriture de mots, lecture à voix haute, répétition espacée.
(() => {
"use strict";
const DATA = window.DATA, CALC = window.CALC;
const app = document.getElementById("app");
const W = Object.fromEntries(DATA.map(w => [w.id, w]));
const ORDRE = ["physico", "biogestion", "bio"]; // la matière la plus calculatoire d'abord
const INTERVALLES = [0, 1, 2, 4, 7, 14]; // jours avant de revoir, par boîte de Leitner

// ---------- sauvegarde ----------
const KEY = window.COMPTE?.key || "plongee-ts3a-v1"; // une sauvegarde par élève connecté
const S = Object.assign({ perles: 0, streak: 0, last: null, box: {}, seen: {}, rec: {}, etoiles: {}, boss: {}, quizPts: 0, quizBest: {}, poissons: [], photo: null, skin: "corail", skins: ["corail"] },
  JSON.parse(localStorage.getItem(KEY) || "{}"));
S.set = Object.assign({ auto: false, lecture: false, grand: false, son: true, calme: false, libre: false, vitesse: 0.95 }, S.set);
const save = () => { S._maj = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); window.COMPTE?.pousser(S); };
// TD guidés (site physico, même origine sur GitHub Pages) ouverts dans un cadre : leur progression vit dans S.td, donc dans le profil
const TD_URL = location.port === "8765" ? "http://localhost:8766/" : "../physico/";
window.PLONGEE_TD = {
  lire() { // première ouverture : reprend la progression déjà faite sur le site TD de cet appareil
    if (!S.td) { try { S.td = JSON.parse(localStorage.getItem("physico-ts3a") || "{}"); } catch { S.td = {}; } }
    return S.td;
  },
  ecrire() { save(); },
};
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

function grade(key, score) { // score : 1 su, 0.5 à moitié, 0 raté
  const b = S.box[key]?.b ?? 0;
  const nb = score === 1 ? Math.min(b + 1, 5) : score === 0.5 ? Math.max(b, 1) : 0;
  S.box[key] = { b: nb, due: addDays(today(), INTERVALLES[nb]) };
}
const status = key => { const x = S.box[key]; return !x ? 1 : x.due <= today() ? 0 : 2; }; // 0 à revoir, 1 nouveau, 2 plus tard

// ---------- outils ----------
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function tex2txt(t) {
  let s = t, prev;
  do { prev = s; s = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1) / ($2)"); } while (s !== prev);
  return s.replace(/\\text\{([^{}]*)\}/g, "$1").replace(/\{,\}/g, ",").replace(/\\times/g, "×").replace(/\\approx/g, "≈")
    .replace(/\\log/g, "log").replace(/\\(qquad|quad|,|;|!| )/g, " ").replace(/\^\{([^{}]*)\}/g, "^$1").replace(/_\{([^{}]*)\}/g, "$1")
    .replace(/_(\w)/g, "$1").replace(/\\[a-zA-Z]+/g, "").replace(/[{}]/g, "");
}
function html(s, num = false) { // texte + formules $…$ ; num : met en valeur les chiffres et leurs unités
  return String(s ?? "").split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g).map((part, i) => {
    if (i % 2 === 0) {
      const t = esc(part);
      return num ? t.replace(/(^|[^\wÀ-ÿ₀-₉⁰-⁹])(\d[\d  ]*(?:[,.]\d+)?(?:\s?(?:à|-|–)\s?\d[\d  ]*(?:[,.]\d+)?)?(?:\s?(?:%|‰|°C|°F|°dGH|°dKH|mg\/L|g\/L|kg\/m³|mol\/L|µm|mm|cm|kg|mL|m³|ppt|jours?|ans?|lux|bar|h|min|g|L|m|j)(?![A-Za-zÀ-ÿ]))?)/g, '$1<b class="num">$2</b>') : t;
    }
    const disp = part.startsWith("$$"), t = part.slice(disp ? 2 : 1, disp ? -2 : -1);
    if (window.katex) { try { return katex.renderToString(t, { displayMode: disp, throwOnError: false }); } catch (e) { /* texte brut */ } }
    return esc(tex2txt(t));
  }).join("");
}

const fmath = t => window.katex ? katex.renderToString(t, { throwOnError: false }) : esc(tex2txt(t));
function parle(s) { // version prononçable
  return tex2txt(String(s).replace(/\$+/g, "")).replace(/×/g, " fois ").replace(/(\d)\s*\/\s*(\d)/g, "$1 sur $2").replace(/≥/g, " supérieur ou égal à ")
    .replace(/≤/g, " inférieur ou égal à ").replace(/≈/g, " environ ").replace(/‰/g, " pour mille").replace(/→/g, ", donne ")
    .replace(/°C/g, " degrés").replace(/\bmg\/L\b/g, "milligrammes par litre").replace(/\bkg\/m³/g, "kilos par mètre cube")
    .replace(/[•|]/g, ", ").replace(/\n+/g, ". ");
}

// ---------- voix et sons ----------
let voix = null;
const choisirVoix = () => { const v = speechSynthesis.getVoices().filter(v => v.lang.startsWith("fr")); voix = v.find(x => /Amélie|Thomas|Audrey|Google/.test(x.name)) || v[0] || null; };
if ("speechSynthesis" in window) { choisirVoix(); speechSynthesis.onvoiceschanged = choisirVoix; }
function lire(texte) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(parle(texte));
  u.lang = "fr-FR"; u.rate = S.set.vitesse; if (voix) u.voice = voix;
  speechSynthesis.speak(u);
}
let actx;
function son(ok) {
  if (!S.set.son) return;
  try {
    actx = actx || new AudioContext();
    const notes = ok ? [660, 880] : [330, 247];
    notes.forEach((fq, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.09;
      o.frequency.value = fq; o.type = "sine"; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
    });
  } catch (e) { /* pas de son */ }
}

// ---------- fabrique d'exercices ----------
function chapitres(wid) { return W[wid].chapitres.map((c, ci) => ({ ...c, ci })); }
function candidats(wid, sorte) {
  const out = [];
  chapitres(wid).forEach(c => {
    if (sorte.startsWith("banque")) { const niv = sorte.split(":")[1]; (c.questions || []).forEach((x, i) => (!niv || x.niv === niv) && out.push({ key: `${wid}:${c.id}:q:${i}`, make: () => qBanque(wid, c, i) })); }
    if (sorte === "def") c.defs.forEach((_, i) => out.push({ key: `${wid}:${c.id}:d:${i}`, make: () => qcmDef(wid, c, i) }));
    if (sorte === "carte") c.cartes.forEach(([q, r], i) => out.push({ key: `${wid}:${c.id}:c:${i}`, make: () => ({ kind: "flash", key: `${wid}:${c.id}:c:${i}`, tag: c.nom, q, r }) }));
    if (sorte === "cours") {
      c.resume.forEach((t, i) => out.push({ key: `${wid}:${c.id}:r:${i}`, learn: true, make: () => ({ kind: "learn", key: `${wid}:${c.id}:r:${i}`, tag: `${c.nom} · l'essentiel`, text: t }) }));
      c.cles.forEach((k, i) => out.push({ key: `${wid}:${c.id}:k:${i}`, learn: true, make: () => ({ kind: "learn", key: `${wid}:${c.id}:k:${i}`, tag: k.g === c.nom ? c.nom : `${c.nom} · ${k.g}`, text: k.t }) }));
    }
  });
  if (sorte === "qcm") W[wid].epreuves.forEach((e, ei) => e.questions.forEach(q => q.choix && out.push({ key: `${wid}:e${ei}:${q.n}`, make: () => qcmExam(wid, ei, q) })));
  return out;
}
function choisir(cands, n, sauf) { // à revoir d'abord, puis nouveaux, puis le reste ; sauf : clés déjà posées
  if (sauf) cands = cands.filter(c => !sauf.has(c.key));
  const score = c => (c.learn ? (S.seen[c.key] ? 2 : c.key.includes(":r:") ? 0 : 0.5) : status(c.key)) + Math.random() * 0.9;
  return cands.map(c => [score(c), c]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1].make());
}
// banque de QCM écrite depuis les supports : options mélangées, explication montrée après chaque réponse
const NIV = { comprendre: "comprendre", retenir: "retenir", appliquer: "cas d'élevage" };
function qBanque(wid, c, i) {
  const x = c.questions[i], ordre = shuffle(x.opts.map((_, k) => k));
  return { kind: "qcm", key: `${wid}:${c.id}:q:${i}`, tag: `${c.nom} · ${NIV[x.niv]}`, q: x.q, opts: ordre.map(k => x.opts[k]), good: ordre.indexOf(x.good), expl: x.expl, c };
}
function qcmDef(wid, c, i) {
  let pool = c.defs.map((d, j) => ({ d, j, c })).filter(x => x.j !== i);
  if (pool.length < 3) pool = chapitres(wid).flatMap(cc => cc.defs.map((d, j) => ({ d, j, c: cc }))).filter(x => !(x.c.id === c.id && x.j === i));
  const autres = shuffle(pool).slice(0, 3).map(x => x.d), [terme, def] = c.defs[i];
  const sens = Math.random() < 0.7; // la plupart du temps : on lit la définition, on choisit un mot court
  const opts = shuffle([[terme, def], ...autres]);
  return sens
    ? { kind: "qcm", key: `${wid}:${c.id}:d:${i}`, tag: c.nom, q: `Quel mot correspond à cette définition ?\n\n${def}`, opts: opts.map(o => o[0]), good: opts.findIndex(o => o[0] === terme) }
    : { kind: "qcm", key: `${wid}:${c.id}:d:${i}`, tag: c.nom, q: `Que veut dire « ${terme} » ?`, opts: opts.map(o => o[1]), good: opts.findIndex(o => o[0] === terme) };
}
function qcmExam(wid, ei, q) {
  return { kind: "qcm", key: `${wid}:e${ei}:${q.n}`, tag: W[wid].epreuves[ei].titre.replace(/^Examen blanc – /, "Examen · "), q: q.q, opts: q.choix, good: q.bonne,
    expl: q.corrige.replace(/^[a-e]\.\s*/, "") };
}
function match(wid, n = 4) {
  const all = chapitres(wid).flatMap(c => c.defs.map((d, i) => ({ d, key: `${wid}:${c.id}:d:${i}`, tag: c.nom })));
  const courts = all.filter(x => x.d[1].length < 110);
  const pris = choisirBrut(courts.length >= n ? courts : all, n);
  return { kind: "match", tag: "", pairs: pris.map(x => x.d), keys: pris.map(x => x.key) };
}
function choisirBrut(list, n) { return list.map(x => [status(x.key) + Math.random() * 0.9, x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); }
const calc = (wid, type) => { const ex = CALC.nouveau(wid, type); return ex && { kind: "calc", key: `${wid}:calc:${ex.type}`, tag: "Calcul guidé", ex }; };

function mission(wid) { // 10 minutes environ ; sans matière : physico-chimie pèse le plus
  const ws = wid ? [wid] : ORDRE, poids = wid ? [1] : [0.45, 0.3, 0.25];
  const n = (tot, k) => Math.max(1, Math.round(tot * poids[k]));
  const learn = [], exo = [];
  ws.forEach((w, k) => {
    learn.push(...choisir(candidats(w, "cours"), wid ? 2 : 1));
    exo.push(...choisir(candidats(w, "banque"), n(5, k)), ...choisir(candidats(w, "def"), n(2, k)), ...choisir(candidats(w, "carte"), n(2, k)), ...choisir(candidats(w, "qcm"), n(1, k)));
    if (CALC.types(w).length) exo.push(calc(w));
  });
  exo.push(match(wid || ORDRE[new Date().getDay() % 3]));
  return [...learn.slice(0, 2), ...shuffle(exo)].slice(0, 14);
}

// ---------- le jeu : sites de plongée, niveaux, étoiles, perles ----------
const NOMS_CALC = { dilution: "Dilution", moles: "Moles et concentration", durete: "Dureté de l'eau", oxygene: "O₂ à saturation", ammoniac: "Ammoniac toxique",
  tampon: "pH d'un tampon", bilanO2: "Bilan d'oxygène", cheptel: "Pmi, charge, densité", ration: "Ration du loup", conversion: "IC et rendement",
  rejets: "Rejets de l'élevage", o2Loup: "O₂ du loup", rgs: "Rapport gonadosomatique" };
const SITE = { physico: "La fosse aux molécules", biogestion: "La ferme du large", bio: "Le récif vivant" };
const CACHE = {};
function etapes(wid) {
  if (CACHE[wid]) return CACHE[wid];
  const w = W[wid], out = [], calcs = CALC.types(wid), chs = chapitres(wid);
  const parChap = w.epreuves.length === chs.length;
  const nbs = chs.map(c => Math.max(2, Math.ceil(c.defs.length / 6)));
  const total = nbs.reduce((a, b) => a + b, 0), tous = Math.max(1, Math.round(total / Math.max(1, calcs.length)));
  let n = 0, ci = 0;
  const calcStage = () => { const t = calcs[ci % calcs.length]; ci++; out.push({ id: `${wid}:calc:${ci}`, type: "calc", titre: NOMS_CALC[t], calc: t }); };
  const boss = k => out.push({ id: `${wid}:boss:${k}`, type: "boss", titre: w.epreuves[k].titre.replace(/^Examen blanc – /, ""), ek: k });
  chs.forEach((c, chi) => {
    const nb = nbs[chi];
    const learn = [...c.resume.map((t, i) => ({ key: `${wid}:${c.id}:r:${i}`, t, g: "L'essentiel" })), ...c.cles.map((k, i) => ({ key: `${wid}:${c.id}:k:${i}`, t: k.t, g: k.g }))];
    const sl = (arr, k) => arr.slice(Math.floor(arr.length * k / nb), Math.floor(arr.length * (k + 1) / nb));
    for (let k = 0; k < nb; k++) {
      out.push({ id: `${wid}:${c.id}:${k}`, type: "cours", titre: c.nom, num: k + 1, nb, c,
        defs: sl(c.defs.map((_, i) => i), k), learn: sl(learn, k), cartes: sl(c.cartes.map((_, i) => i), k), qs: sl((c.questions || []).map((_, i) => i), k), exos: sl((c.exos || []).map((_, i) => i), k) });
      n++;
      if (calcs.length && ci < calcs.length && n % tous === 0) calcStage();
    }
    if (parChap) { if (chi === chs.length - 1) while (ci < calcs.length) calcStage(); boss(chi); }
  });
  if (!parChap) { while (ci < calcs.length) calcStage(); w.epreuves.forEach((_, k) => boss(k)); }
  return (CACHE[wid] = out);
}
function contenu(wid, et) { // les questions d'un niveau, en alternant cours et questions
  if (et.type === "calc") return Array.from({ length: 3 }, () => calc(wid, et.calc));
  if (et.type === "boss") {
    const e = W[wid].epreuves[et.ek];
    return e.questions.map(q => q.choix ? qcmExam(wid, et.ek, q) : { kind: "open", key: `${wid}:e${et.ek}:${q.n}`, tag: q.partie.replace(/ \(.*\)/, ""), q: q.q, r: q.corrige });
  }
  const c = et.c;
  const lecons = et.learn.slice(0, 6).map(l => ({ kind: "learn", key: l.key, tag: l.g === c.nom ? c.nom : `${c.nom} · ${l.g}`, text: l.t, c, check: verifLecon(wid, c, l.t) }));
  const qs = shuffle([...et.defs.map(i => qcmDef(wid, c, i)), ...et.cartes.map(i => ({ kind: "flash", key: `${wid}:${c.id}:c:${i}`, tag: c.nom, q: c.cartes[i][0], r: c.cartes[i][1] }))]);
  const calcs = (CALC_CHAP[c.id] || (wid === "biogestion" ? CALC.types(wid) : [])).filter(t => CALC.types(wid).includes(t));
  const banque = (et.qs || []).map(i => qBanque(wid, c, i));
  if (!banque.length) qs.push(...chiffres(wid, c, 2));
  shuffle(qs);
  // exercices et calcul répartis tôt dans le niveau, pas tous à la fin
  const speciaux = [...et.exos.map(i => exo(wid, c, i)), ...(calcs.length ? [calc(wid, calcs[Math.floor(Math.random() * calcs.length)])] : [])];
  speciaux.forEach((x, k) => qs.splice(Math.min(qs.length, 1 + k * 3), 0, x));
  // chaque leçon est suivie tout de suite d'une question sur elle, puis de deux questions du niveau
  const tous = nombresChap(c), out = [];
  lecons.forEach(l => {
    out.push(l);
    const b = proche(banque, l.text), t = b || trou(wid, c, l.key + ":t", l.text, l.tag, tous); if (t) out.push(t);
    out.push(...banque.splice(0, 1), ...qs.splice(0, 1));
  });
  out.push(...banque, ...qs);
  if (et.defs.length >= 4) {
    const pris = shuffle(et.defs).slice(0, 4);
    out.push({ kind: "match", tag: "", pairs: pris.map(i => c.defs[i]), keys: pris.map(i => `${wid}:${c.id}:d:${i}`) });
  }
  return out;
}
// la question de la banque qui partage le plus de mots avec une leçon (retirée de la liste), sinon null
function proche(liste, texte) {
  const m = MOTS(texte); let best = -1, sc = 1;
  liste.forEach((x, i) => { const n = [...MOTS(x.q + " " + x.opts[x.good])].filter(w => m.has(w)).length; if (n > sc) { sc = n; best = i; } });
  return best < 0 ? null : liste.splice(best, 1)[0];
}
// question posée sous une leçon : la carte ou la définition du chapitre qui partage le plus de mots avec elle
const MOTS = t => new Set((t.toLowerCase().match(/[a-zà-ÿ₀-₉]{5,}/g) || []));
function verifLecon(wid, c, texte) {
  const m = MOTS(texte), score = t => [...MOTS(t)].filter(x => m.has(x)).length;
  const cands = [...c.cartes.map((k, i) => ({ s: score(k[0] + " " + k[1]), carte: i })), ...c.defs.map((d, i) => ({ s: score(d[0] + " " + d[1]) + (m.has(d[0].toLowerCase()) ? 3 : 0), def: i }))];
  const best = cands.sort((a, b) => b.s - a.s)[0];
  if (!best) return null;
  if (best.def != null) return qcmDef(wid, c, best.def);
  const [q, r] = c.cartes[best.carte], autres = shuffle(c.cartes.filter((_, j) => j !== best.carte)).slice(0, 3).map(k => k[1]);
  if (autres.length < 3) return null;
  const opts = shuffle([r, ...autres]);
  return { kind: "qcm", key: `${wid}:${c.id}:c:${best.carte}`, tag: c.nom, q, opts, good: opts.indexOf(r) };
}
// calculs guidés qui vont avec chaque chapitre
const CALC_CHAP = { "chimie-de-l-eau": ["dilution", "moles", "tampon"], "paramètres-de-l-eau": ["durete", "ammoniac"],
  "gaz-dissous-et-oxygénation": ["oxygene", "bilanO2"], "physico-chimie": ["moles", "dilution", "oxygene"], "repro-et-chronomorpho": ["rgs"] };
const exo = (wid, c, i) => ({ kind: "exo", key: `${wid}:${c.id}:x:${i}`, tag: `${c.nom} · exercice`, ex: c.exos[i], c });
// « quel chiffre manque ? » : un chiffre clé du cours avec un nombre caché ; les leurres sont d'autres nombres du même chapitre
const NB = /(?<![\p{L}\d,.₀-₉⁰-⁹])\d+(?:,\d+)?(?![\d,]*\p{L}\d)(?![\d₀-₉⁰-⁹])/gu;
const nombresChap = c => [...new Set([...c.resume, ...c.cles.map(k => k.t)].flatMap(t => t.replace(/\$[^$]*\$/g, "").match(NB) || []))];
function trou(wid, c, key, t, tag, tous) { // cache un nombre du texte (hors formules $…$) ; null si rien d'utilisable
  if (t.length > 260) return null;
  const maths = [...t.matchAll(/\$[^$]*\$/g)].map(m => [m.index, m.index + m[0].length]);
  const nbs = [...t.matchAll(NB)].filter(m => !maths.some(([a, b]) => m.index >= a && m.index < b) && (x => x && (x >= 1.5 || m[0].includes(",")))(parseFloat(m[0].replace(",", "."))));
  for (const m of shuffle(nbs)) {
    const v = m[0], x = parseFloat(v.replace(",", "."));
    const proches = shuffle(tous.filter(o => o !== v && (r => r > 0.2 && r < 5 && r !== 1)(parseFloat(o.replace(",", ".")) / x)));
    const dec = (v.split(",")[1] || "").length, f = y => y.toFixed(dec).replace(".", ",");
    const leurres = [...new Set([...proches, ...[0.5, 2, 3, 0.1, 10].map(k => f(x * k))])].filter(o => o !== v).slice(0, 3);
    if (leurres.length < 3) continue;
    const opts = shuffle([v, ...leurres]);
    return { kind: "qcm", key, tag, c, q: `Quel nombre manque ?\n\n${t.slice(0, m.index)}____${t.slice(m.index + v.length)}`, opts, good: opts.indexOf(v), expl: t };
  }
  return null;
}
function chiffres(wid, c, n) {
  const tous = nombresChap(c), out = [];
  for (const i of shuffle(c.cles.map((_, i) => i))) {
    if (out.length >= n) break;
    const k = c.cles[i], t = trou(wid, c, `${wid}:${c.id}:n:${i}`, k.t, k.g === c.nom ? c.nom : `${c.nom} · ${k.g}`, tous);
    if (t) out.push(t);
  }
  return out;
}
const etoilesDe = id => S.etoiles[id] || 0;
const ouvert = (wid, i) => S.set.libre || i === 0 || etoilesDe(etapes(wid)[i - 1].id) > 0;
const totalEtoiles = () => Object.values(S.etoiles).reduce((a, b) => a + b, 0);
const etoilesSite = wid => etapes(wid).reduce((a, e) => a + etoilesDe(e.id), 0);
const profondeur = () => totalEtoiles() * 3; // 3 m par étoile
const creasDebloquees = () => Object.entries(ART.CREA).filter(([, c]) => totalEtoiles() >= c.seuil).map(([k]) => k);
function noteEtoiles(s) {
  if (s.panne) return 0;
  if (s.note != null) return s.note >= 14 ? 3 : s.note >= 10 ? 2 : s.note >= 6 ? 1 : 0;
  const p = s.max ? s.pts / s.max : 1;
  return p >= 0.9 ? 3 : p >= 0.7 ? 2 : p >= 0.4 ? 1 : 0;
}

// ---------- état ----------
let ecran = "port", seance = null, monde = null, modal = false, choixSkin = null;
function aller(e, w) { ecran = e; if (w) monde = w; render(true); }
function demarrer(titre, items, opts = {}) {
  seance = { titre, items: items.filter(Boolean), i: 0, o2: O2_MAX, pts: 0, max: 0, combo: 0, perles: 0, t0: Date.now(), wid: opts.wid, etape: opts.etape, epreuve: opts.epreuve, etat: {} };
  ecran = "seance"; render(true);
}
const O2_MAX = 5;
function gain(ok, poids = 1) {
  const s = seance; s.max += poids; s.pts += ok * poids;
  if (ok === 1) {
    s.combo++; s.pop = s.combo >= 2; const p = 1 + (s.combo >= 3 ? 1 : 0); s.perles += p; S.perles += p; s.flash = p;
    if (s.combo % 3 === 0 && s.o2 < O2_MAX) { s.o2++; s.recharge = true; } // 3 bonnes d'affilée : une bulle d'oxygène en plus
  } else if (ok === 0) { s.combo = 0; if (s.etape) { s.o2--; s.perte = true; } }
  else s.combo = 0;
  son(ok === 1); save();
  if (s.raid) raidCoup(ok); else if (s.combat) resoudre(ok); else if (s.quiz) quizPoints(ok);
}
function suivant() {
  window.speechSynthesis?.cancel();
  if (seance.raid) return raidSuite();
  if (seance.combat) return combatSuite();
  if (seance.etape && seance.o2 <= 0) { seance.panne = true; return fin(); }
  seance.i++; seance.etat = {};
  if (seance.i >= seance.items.length) return fin();
  render(true);
}
function fin() {
  if (seance.quiz) return finQuiz();
  const d = today(), s = seance;
  if (S.last !== d) { S.streak = S.last === addDays(d, -1) ? S.streak + 1 : 1; S.last = d; }
  if (s.epreuve) { s.note = s.max ? 20 * s.pts / s.max : 0; S.rec[s.epreuve] = Math.max(S.rec[s.epreuve] || 0, s.note); }
  const creasAvant = creasDebloquees();
  if (s.etape) {
    s.etoiles = noteEtoiles(s);
    const avant = etoilesDe(s.etape.id), bonus = Math.max(0, s.etoiles - avant) * (s.etape.type === "boss" ? 15 : 5);
    if (s.etoiles > avant) S.etoiles[s.etape.id] = s.etoiles;
    s.bonus = bonus; S.perles += bonus; s.record = Math.max(avant, s.etoiles);
  }
  s.nouvelles = creasDebloquees().filter(k => !creasAvant.includes(k));
  save(); ecran = "fin"; render(true);
}

// ---------- éléments communs ----------
const ICON = {
  quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/></svg>',
  arene: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M13 2 5 13h6l-1 9 8-11h-6z"/></svg>',
  son: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  fermer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>',
  carte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 8l5-5 5 5"/><path d="M4 21h16"/></svg>',
  aquarium: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 12q4 -6 12 -2l5 -4v12l-5 -4q-8 4 -12 -2z"/><circle cx="8" cy="11" r="1" fill="currentColor"/></svg>',
  td: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h3"/></svg>',
  boutique: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="9" width="17" height="8" rx="4"/><path d="M9 9V6h6v3M20 13h1"/><circle cx="14" cy="13" r="1.5"/></svg>',
};
function hud(gauche) {
  return `<header class="hud enter" style="--i:0">${gauche || ART.logo(36)}<div class="compteurs">
    <span class="cpt" title="Perles">${ART.perle(22)}<b>${S.perles}</b></span>
    <span class="cpt" title="Étoiles">${ART.etoile(true, 22)}<b>${totalEtoiles()}</b></span>
    ${S.streak ? `<span class="cpt" title="Jours d'affilée">${ART.vague(22)}<b>${S.streak} j</b></span>` : ""}
    <button class="icon-btn press grow" data-a="reglages" aria-label="Réglages">${ICON.reglages}</button></div></header>`;
}
function nav(actif) {
  const t = (id, label) => `<button class="tab press ${actif === id ? "actif" : ""}" data-a="nav" data-v="${id}">${ICON[id]}<span>${label}</span></button>`;
  return `<nav class="nav">${t("carte", "Cours")}${t("quiz", "Quiz")}${t("td", "TD")}${t("arene", "Arène")}${t("aquarium", "Aquarium")}${t("boutique", "Chantier")}</nav>`;
}

// ---------- écran : le port (accueil) ----------
// poissons gagnés au quiz qui nagent dans un décor (aquarium, accueil)
function nageursQuiz(haut = 18, pas = 14) {
  return POISSONS.filter(p => !p.skin && S.poissons.includes(p.id)).map((p, i) => p.id === "huitre"
    ? `<img class="px huitre-bac" src="${BOSS.sprite("huitre")}" alt="${p.nom}">`
    : `<div class="nageur" style="top:${haut + i * pas}%;--d:${14 + i * 3}s;--r:-${i * 4}s"><img class="px" src="${BOSS.sprite(p.id)}" alt="${p.nom}"></div>`).join("");
}
function vTD() { return { main: `<iframe class="td-cadre" src="${TD_URL}" title="TD guidés : physico-chimie et biogestion"></iframe>`, nav: nav("td") }; }
function vPort() {
  const sites = ORDRE.map((w, i) => {
    const et = etapes(w), e = etoilesSite(w), max = et.length * 3, faits = et.filter(x => etoilesDe(x.id) > 0).length;
    return `<button class="site press grow enter" style="--i:${i + 3}" data-a="site" data-w="${w}">${ART.embleme(w, 76)}
      <span class="site-txt"><b>${W[w].nom}</b><span>${SITE[w]} · ${faits} niveau${faits > 1 ? "x" : ""} sur ${et.length}</span>
      <span class="jauge"><i style="width:${100 * e / max}%"></i></span></span>
      <span class="site-et">${ART.etoile(true, 20)}${e}<small>/${max}</small></span></button>`;
  }).join("");
  return { main: `${hud()}
    <section class="hero">
      <div class="hero-txt enter" style="--i:1"><h1 class="reveal">Prêt à plonger ?</h1>
        <p>Profondeur atteinte : <b class="num">${profondeur() ? "−" : ""}${profondeur()} m</b>. Chaque étoile te fait descendre de 3 mètres.</p></div>
      <div class="scene-accueil reveal" style="background-image:url(${BOSS.fond("accueil")})">${nageursQuiz(36, 11)}
        <img class="px sub-accueil" src="${BOSS.sousMarin(ART.SKINS.find(k => k.id === S.skin) || ART.SKINS[0])}" alt="Ton sous-marin"></div>
    </section>
    <h2 class="enter" style="--i:3">Tes trois sites de plongée</h2>
    <div class="sites">${sites}</div>`,
    dock: `<button class="btn primary press grow" data-a="mission">Plongée du jour<span class="sub">10 minutes, les questions à revoir en priorité</span></button>`, nav: nav("carte") };
}

// ---------- écran : la carte d'un site ----------
function vCarte() {
  const et = etapes(monde), pas = 156, H = et.length * pas + 120;
  const xs = et.map((_, i) => 50 + 26 * Math.sin(i * 1.15));
  const ys = et.map((_, i) => 70 + i * pas);
  let courant = et.findIndex((e, i) => ouvert(monde, i) && etoilesDe(e.id) === 0);
  if (courant < 0) courant = et.length - 1;
  let d = `M${xs[0]} ${ys[0]}`;
  for (let i = 1; i < et.length; i++) d += ` C${xs[i - 1]} ${ys[i - 1] + pas / 2} ${xs[i]} ${ys[i] - pas / 2} ${xs[i]} ${ys[i]}`;
  const creas = Object.keys(ART.CREA);
  const deco = et.map((_, i) => i % 3 === 1 ? `<div class="deco" style="top:${ys[i] - 30}px;${xs[i] > 50 ? "left:9%" : "right:4%"}">${ART.crea(creas[(i + 2) % creas.length], 84, !creasDebloquees().includes(creas[(i + 2) % creas.length]))}</div>` : "").join("");
  const marques = et.map((_, i) => `<span class="prof" style="top:${ys[i] - 8}px">−${(i + 1) * 10} m</span>`).join("");
  const noeuds = et.map((e, i) => {
    const ok = ouvert(monde, i), n = etoilesDe(e.id), cls = !ok ? "verrou" : e.type;
    const lbl = e.type === "cours" ? `${e.titre} ${e.num}/${e.nb}` : e.type === "calc" ? `Atelier : ${e.titre}` : `Boss : ${e.titre}`;
    return `<div class="noeud ${cls} ${i === courant ? "courant" : ""} enter" style="--i:${Math.min(i, 12)};left:${xs[i]}%;top:${ys[i]}px">
      <button class="pastille press grow" data-a="niveau" data-k="${i}" ${ok ? "" : "disabled"} aria-label="${esc(lbl)}">${ART.picto(ok ? e.type : "verrou", e.type === "boss" ? 50 : 40)}</button>
      <div class="et">${[1, 2, 3].map(k => ART.etoile(k <= n, 16)).join("")}</div><div class="nom">${esc(lbl)}</div>
      ${i === courant ? `<div class="avatar ${xs[i] > 50 ? "g" : "d"}">${ART.sub(S.skin, 110)}</div>` : ""}</div>`;
  }).join("");
  return { main: `${hud(`<button class="icon-btn press grow" data-a="nav" data-v="carte" aria-label="Retour au port">${ICON.retour}</button>`)}
    <section class="tete-site enter" style="--i:1">${ART.embleme(monde, 88)}<div><h1 class="reveal">${W[monde].nom}</h1>
      <p>${SITE[monde]} · ${ART.etoile(true, 18)} <b>${etoilesSite(monde)}</b> sur ${et.length * 3}</p></div></section>
    <div class="carte" style="height:${H}px">
      <svg class="trace" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>
      ${marques}${deco}${noeuds}</div>`,
    dock: `<button class="btn primary press grow" data-a="niveau" data-k="${courant}">${courant === 0 && !etoilesDe(et[0].id) ? "Commencer la descente" : "Continuer la descente"}<span class="sub">${esc(et[courant].type === "boss" ? "Boss : " + et[courant].titre : et[courant].type === "calc" ? "Atelier : " + et[courant].titre : et[courant].titre + " " + et[courant].num + "/" + et[courant].nb)}</span></button>`, nav: nav("carte"), scroll: courant };
}

// ---------- écran : l'aquarium ----------
function vAquarium() {
  const dispo = creasDebloquees(), tot = totalEtoiles();
  const places = { poisson: [8, 30], loup: [52, 16], crevette: [30, 66], meduse: [74, 6], crabe: [64, 70], tortue: [10, 58], raie: [38, 36], pieuvre: [82, 44], baleine: [20, 4] };
  // chaque créature bouge à sa façon : les nageurs vont et viennent, crabe et crevette marchent, méduse et pieuvre dérivent
  const mvt = (k, i) => {
    if (k === "meduse" || k === "pieuvre") return `class="mvt derive" style="--d:${5 + i % 3}s;--r:-${i}s"`;
    const dir = places[k][0] < 50 ? 1 : -1;
    if (k === "crabe" || k === "crevette") return `class="mvt marche" style="--d:${9 + i % 4}s;--r:-${i * 2}s;--amp:${dir * 60}px"`;
    const f1 = dir * (k === "tortue" ? 1 : -1); // les dessins regardent à gauche, sauf la tortue
    return `class="mvt balade" style="--d:${12 + i % 5 * 2}s;--r:-${i * 3}s;--amp:${dir * 180}px;--f1:${f1};--f2:${-f1}"`;
  };
  const bac = Object.keys(ART.CREA).filter(k => dispo.includes(k)).map((k, i) => `<div class="bete enter" style="--i:${i};left:${places[k][0]}%;top:${places[k][1]}%"><div ${mvt(k, i)}>${ART.crea(k, 120)}</div></div>`).join("");
  const liste = Object.entries(ART.CREA).map(([k, c], i) => {
    const ok = dispo.includes(k);
    return `<div class="fiche-crea enter" style="--i:${i + 2}">${ART.crea(k, 88, !ok)}<b>${ok ? c.nom : "Inconnue"}</b><span>${ok ? "Dans ton bassin" : `À ${c.seuil} étoiles`}</span></div>`;
  }).join("");
  const prochaine = Object.values(ART.CREA).find(c => c.seuil > tot);
  const poissonsQ = POISSONS.filter(p => !p.skin);
  const nageurs = nageursQuiz();
  const pq = poissonsQ.map((p, i) => { const ok = S.poissons.includes(p.id);
    return `<div class="fiche-crea enter" style="--i:${i + 2}"><img class="px ${ok ? "" : "ombre"}" src="${BOSS.sprite(p.id)}" alt=""><b>${ok ? p.nom : "Inconnu"}</b><span>${ok ? "Dans ton bassin" : `À ${p.seuil} points de quiz`}</span></div>`; }).join("");
  return { main: `${hud()}
    <h1 class="reveal">Ton aquarium</h1>
    <p class="enter" style="--i:1">${dispo.length} créature${dispo.length > 1 ? "s" : ""} sur ${Object.keys(ART.CREA).length}. ${prochaine ? `Encore <b class="num">${prochaine.seuil - tot}</b> étoile${prochaine.seuil - tot > 1 ? "s" : ""} pour la suivante.` : "Tu les as toutes trouvées."}</p>
    <div class="bac reveal"><div class="sol"></div>${ART.decorBac()}${bac}${nageurs}</div>
    <div class="collection">${liste}</div>
    <h2 class="enter">Poissons du quiz</h2>
    <p class="muted enter">Gagnés avec tes points de quiz : <b class="num">${S.quizPts} points</b> au total.</p>
    <div class="collection">${pq}</div>`, nav: nav("aquarium") };
}

// ---------- écran : le chantier (boutique de skins) ----------
function vBoutique() {
  const sel = ART.SKINS.find(s => s.id === (choixSkin || S.skin));
  const possede = S.skins.includes(sel.id), equipe = S.skin === sel.id;
  if (sel.id === "photo") return vChantierPhoto(sel);
  const tuiles = ART.SKINS.map((s, i) => `<button class="skin press grow enter ${s.id === sel.id ? "sel" : ""}" style="--i:${i + 2}" data-a="skin" data-v="${s.id}">
    ${ART.sub(s.id, 120)}<b>${s.nom}</b><span>${etiquetteSkin(s)}</span></button>`).join("");
  const peut = S.perles >= sel.prix;
  const dock = equipe ? `<button class="btn press" disabled>${sel.nom} est ton sous-marin actuel</button>`
    : possede ? `<button class="btn primary press grow" data-a="equiper">Prendre le ${sel.nom}</button>`
    : `<button class="btn primary press grow" data-a="acheter" ${peut ? "" : "disabled"}>${peut ? `Acheter le ${sel.nom} pour ${sel.prix} perles` : `Il te manque ${sel.prix - S.perles} perles`}</button>`;
  return { main: `${hud()}
    <h1 class="reveal">Le chantier naval</h1>
    <p class="enter" style="--i:1">Gagne des perles en répondant juste, puis repeins ton sous-marin.</p>
    <div class="vitrine reveal">${ART.sub(sel.id, 340)}</div>
    <div class="skins">${tuiles}</div>`, dock, nav: nav("boutique") };
}

const etiquetteSkin = s => S.skin === s.id ? "Équipé" : S.skins.includes(s.id) ? "Au garage" : s.quiz ? `${SEUIL_PHOTO} points de quiz` : `${ART.perle(16)} ${s.prix}`;
function vChantierPhoto(sel) {
  const tuiles = ART.SKINS.map((s, i) => `<button class="skin press grow enter ${s.id === sel.id ? "sel" : ""}" style="--i:${i + 2}" data-a="skin" data-v="${s.id}">
    ${ART.sub(s.id, 120)}<b>${s.nom}</b><span>${etiquetteSkin(s)}</span></button>`).join("");
  const ok = photoOuverte() || S.skins.includes("photo");
  const choisir = t => `<label class="btn ${t ? "primary" : ""} press grow fichier">${S.photo ? "Changer de photo" : "Choisir une photo"}<input type="file" accept="image/*" data-photo hidden></label>`;
  const dock = !ok ? `<button class="btn press" disabled>Il te faut ${SEUIL_PHOTO} points de quiz : tu en as ${S.quizPts}</button>`
    : !S.photo ? choisir(true)
    : S.skin === "photo" ? `<div class="row">${choisir(false)}<button class="btn press" disabled>Équipé</button></div>`
    : `<div class="row">${choisir(false)}<button class="btn primary press grow" data-a="equiper">Prendre ce sous-marin</button></div>`;
  return { main: `${hud()}
    <h1 class="reveal">Le chantier naval</h1>
    <p class="enter" style="--i:1">${ok ? "Mets la photo de ton choix sur ton sous-marin : elle est recadrée et pixelisée pour coller au style du jeu. Elle reste dans ta sauvegarde, et tes coéquipiers la voient en raid." : `Le skin photo se débloque à ${SEUIL_PHOTO} points de quiz. Joue au quiz chrono pour y arriver.`}</p>
    <div class="vitrine reveal">${ART.sub("photo", 340)}${S.photo ? `<img class="px apercu-px" src="${BOSS.sousMarin(sel)}" alt="Version pixel du sous-marin">` : ""}</div>
    <div class="skins">${tuiles}</div>`, dock, nav: nav("boutique") };
}
// photo → 80 × 44 px, couleurs réduites, pour un rendu pixel et une sauvegarde légère
function importerPhoto(fichier) {
  if (!fichier || !fichier.type.startsWith("image/")) return;
  const url = URL.createObjectURL(fichier), im = new Image();
  im.onload = async () => {
    const W = 80, H = 44, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d");
    const r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r;
    c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    const d = c.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = Math.round(d.data[i + k] / 32) * 32 - (d.data[i + k] > 240 ? 1 : 0);
    c.putImageData(d, 0, 0); URL.revokeObjectURL(url);
    S.photo = cv.toDataURL("image/png"); if (!S.skins.includes("photo")) S.skins.push("photo"); S.skin = "photo";
    window.PHOTO_SKIN = S.photo; await BOSS.setPhoto(S.photo); save(); son(true); render();
  };
  im.src = url;
}

// ---------- écran : résultats ----------
function vFin() {
  if (seance.quiz) return vFinQuiz();
  const s = seance, pct = s.max ? Math.round(100 * s.pts / s.max) : 100, n = s.etoiles;
  const etoiles = n != null ? `<div class="grandes-etoiles">${[1, 2, 3].map(k => `<span class="${k <= n ? "gagne" : ""}" style="--i:${k}">${ART.etoile(k <= n, 84)}</span>`).join("")}</div>` : "";
  const titre = s.panne ? "Plus d'oxygène, remontée d'urgence" : n == null ? "Plongée terminée" : n === 0 ? "Remonte et retente ta chance" : n === 3 ? "Plongée parfaite" : "Niveau réussi";
  const note = s.note != null ? `<p>Note de l'épreuve : <b class="num">${s.note.toFixed(1).replace(".", ",")} / 20</b>. Record : ${S.rec[s.epreuve].toFixed(1).replace(".", ",")} / 20.</p>` : `<p>${pct} % de bonnes réponses.</p>`;
  const nouv = (s.nouvelles || []).map(k => `<div class="nouvelle enter" style="--i:6">${ART.crea(k, 120)}<div><b>Nouvelle créature : ${ART.CREA[k].nom}</b><span>Elle t'attend dans ton aquarium.</span></div></div>`).join("");
  const et = s.etape && etapes(s.wid), idx = et ? et.findIndex(e => e.id === s.etape.id) : -1, suivantOk = et && idx < et.length - 1 && ouvert(s.wid, idx + 1);
  const dock = s.etape
    ? `<div class="row"><button class="btn press grow" data-a="rejouer">Rejouer</button>${suivantOk ? `<button class="btn primary press grow" data-a="niveau" data-k="${idx + 1}">Niveau suivant</button>` : `<button class="btn primary press grow" data-a="site" data-w="${s.wid}">Retour à la carte</button>`}</div>`
    : `<div class="row"><button class="btn press grow" data-a="nav" data-v="carte">Retour au port</button><button class="btn primary press grow" data-a="mission">Encore une plongée</button></div>`;
  return { main: `<section class="resultat">
    <div class="sub-fin reveal">${ART.sub(S.skin, 220)}</div>
    <h1 class="reveal" style="--i:1">${titre}</h1>${etoiles}
    <div class="gains enter" style="--i:4"><span>${ART.perle(30)}<b>+${s.perles + (s.bonus || 0)}</b> perles</span>${n ? `<span>${ART.etoile(true, 30)}<b>${n}</b> étoile${n > 1 ? "s" : ""}</span>` : ""}</div>
    <div class="enter" style="--i:5">${note}<p class="muted">${s.panne ? "Chaque erreur coûte une bulle d'oxygène ; 3 bonnes réponses d'affilée en rendent une. Retente le niveau, les questions ratées reviendront." : n === 0 ? "Il faut au moins 40 % de bonnes réponses pour ouvrir la suite. Les questions ratées reviendront." : "Fais une pause de 3 à 5 minutes avant la prochaine plongée : lève-toi, bois un verre d'eau."}</p></div>
    ${nouv}</section>`, dock };
}

function vAide() {
  const it = seance?.items[seance.i], c = it?.c, f = c?.formules || [];
  const corps = f.length ? f.map(b => `<h3>${html(b.titre)}</h3>` + b.lignes.map(l => `<p>${html(l, true)}</p>`).join("")).join("")
    : `<h3>L'essentiel du chapitre</h3>` + (c?.resume || []).map(l => `<p>${html(l, true)}</p>`).join("");
  return `<div class="backdrop" data-a="fermer-modal"></div><div class="modal sheet aide" role="dialog" aria-label="Aide"><h2>Formules</h2><div class="chap">${esc(c?.nom || "")}</div>${corps}
    <button class="btn primary press grow" data-a="fermer-modal" data-force="1">Retour à la question</button></div>`;
}
function vReglages() {
  const t = (k, label, sub) => `<label class="toggle"><span>${label}<small>${sub}</small></span><input type="checkbox" data-set="${k}" ${S.set[k] ? "checked" : ""}></label>`;
  return `<div class="backdrop" data-a="fermer-modal"></div><div class="modal sheet" role="dialog" aria-label="Réglages"><h2>Réglages</h2>
    ${t("auto", "Lecture automatique", "Chaque question est lue dès qu'elle s'affiche.")}
    ${t("lecture", "Texte aéré", "Lettres et mots plus espacés, lignes plus hautes.")}
    ${t("grand", "Grand texte", "Augmente la taille de tout le texte.")}
    ${t("son", "Sons", "Un petit son pour chaque bonne ou mauvaise réponse.")}
    ${t("libre", "Tous les niveaux ouverts", "Pratique la veille d'un examen pour réviser où tu veux.")}
    ${t("calme", "Sans animation", "Supprime les mouvements à l'écran.")}
    <label class="toggle"><span>Vitesse de la voix<small>Pour la lecture à voix haute.</small></span><input type="range" min="0.7" max="1.2" step="0.05" value="${S.set.vitesse}" data-set="vitesse"></label>
    ${window.COMPTE ? `<p class="muted">Connecté : ${esc(COMPTE.pseudo)}. Ta progression est sauvegardée en ligne.</p><button class="btn press grow" data-a="deconnexion">Me déconnecter</button>` : ""}
    <button class="btn primary press grow" data-a="fermer-modal" data-force="1">Fermer</button></div>`;
}

function render(nouveau) {
  const dessiner = () => {
    if (ecran !== "raid" && raid?.hall) fermerHall();
    document.body.classList.toggle("lecture", S.set.lecture);
    document.body.classList.toggle("grand", S.set.grand);
    document.body.classList.toggle("calme", S.set.calme);
    const v = { port: vPort, quiz: vQuiz, arene: vArene, raid: vRaidSalon, carte: vCarte, aquarium: vAquarium, boutique: vBoutique, td: vTD, seance: vSeance, fin: vFin }[ecran]?.() || vPort();
    app.innerHTML = `<main class="ecran-${ecran}">${v.main}</main>` + (v.dock ? `<div class="dock ${v.nav ? "avec-nav" : ""}"><div>${v.dock}</div></div>` : "") + (v.nav || "") + (modal === "aide" ? vAide() : modal ? vReglages() : "");
    const inp = document.getElementById("calc-in"); if (inp) inp.focus();
    if (nouveau) {
      const cur = app.querySelector(".noeud.courant");
      if (cur) cur.scrollIntoView({ block: "center" }); else window.scrollTo(0, 0);
      if (ecran === "seance" && S.set.auto) lire(texteCourant());
    }
  };
  if (nouveau && document.startViewTransition && !S.set.calme && ecran !== "td") document.startViewTransition(dessiner); else dessiner(); // pas de transition autour du cadre TD
}

function vSeance() {
  const s = seance; if (s.raid) return vRaid(); if (s.combat) return vCombat();
  const prog = 100 * s.i / s.items.length;
  const Q = s.quiz, itq = s.items[s.i], eq = s.etat;
  if (Q && itq.kind === "qcm" && eq.rep == null && !eq.t0) { // chrono de la question
    eq.t0 = Date.now(); clearTimeout(chronoQuiz);
    chronoQuiz = setTimeout(() => { if (seance === s && s.items[s.i] === itq && eq.rep == null) { eq.rep = -2; grade(itq.key, 0); gain(0); son(false); render(); } }, QUIZ_T);
  }
  const resteQ = Q && eq.rep == null ? Math.max(0, QUIZ_T - (Date.now() - eq.t0)) : 0;
  const chrono = Q ? `<div class="chrono" aria-label="Temps restant"><i style="--de:${100 * resteQ / QUIZ_T}%;animation-duration:${resteQ}ms"></i></div>` : "";
  const o2 = s.etape ? `<div class="o2 ${s.perte ? "ko" : s.recharge ? "ok" : ""}" aria-label="Oxygène : ${s.o2} sur ${O2_MAX}">${Array.from({ length: O2_MAX }, (_, k) => `<i class="${k < s.o2 ? "plein" : ""}"></i>`).join("")}</div>` : "";
  const top = `<div class="top"><button class="icon-btn press grow" data-a="quitter" aria-label="Quitter">${ICON.fermer}</button>
    <div class="piste"><div class="progress"><i style="width:${prog}%"></i></div><div class="sous-marin" style="left:${prog}%">${ART.sub(S.skin, 56)}</div></div>${o2}<span class="combo ${s.pop ? "pop" : ""}">${s.combo >= 2 ? "×" + s.combo : ""}</span>${Q ? `<span class="score-quiz" aria-label="Score">${Q.score}</span>${Q.dernier ? `<span class="gainpop">+${Q.dernier.pts}${Q.dernier.mult > 1 ? " ×" + Q.dernier.mult : ""}</span>` : ""}` : s.flash ? `<span class="gainpop">+${s.flash}</span>` : ""}
    <button class="icon-btn press grow" data-a="lire" aria-label="Lire à voix haute">${ICON.son}</button></div>${chrono}`;
  s.pop = false; s.flash = 0; s.perte = false; s.recharge = false; if (Q) Q.dernier = null;
  const { main, dock } = corpsItem();
  return { main: top + `<div class="enter" id="it">${main}</div>`, dock };
}
function corpsItem() {
  const s = seance, it = s.items[s.i], e = s.etat;
  let main = "", dock = "";
  const cont = (t = "Continuer") => `<button class="btn press grow primary" data-a="suivant">${t}</button>`;

  if (it.kind === "learn") {
    const guide = { physico: "poisson", biogestion: "loup", bio: "crevette" }[it.key.split(":")[0]] || "poisson";
    main = `<div class="lecon"><div class="guide reveal">${ART.crea(guide, 120)}</div><div class="bulle enter" style="--i:1"><div class="learn">${html(it.text, true)}</div></div></div>`;
    const q = it.check;
    if (q) {
      main += `<div class="verif enter" style="--i:2"><div class="lbl">Pour vérifier que c'est compris</div><div class="question">${html(q.q.split("\n\n")[0])}</div>${q.q.includes("\n\n") ? `<div class="extrait">${html(q.q.split("\n\n").slice(1).join("\n\n"))}</div>` : ""}`
        + q.opts.map((o, k) => {
          const cls = e.rep == null ? "" : k === q.good ? "good ok" : k === e.rep ? "bad ko" : "";
          return `<button class="btn press grow opt ${cls}" data-a="choix" data-k="${k}" ${e.rep != null ? "disabled" : ""}><span class="k">${k + 1}</span><span>${html(o)}</span></button>`;
        }).join("") + (e.rep != null ? `<div class="enter feedback ${e.rep === q.good ? "good" : "bad"}">${e.rep === q.good ? "Bien vu, c'est assimilé." : e.rep < 0 ? `La réponse est la ${q.good + 1}. Relis la bulle au-dessus.` : `C'était la ${q.good + 1}. Relis la bulle au-dessus, elle revient plus tard.`}</div>` : "") + `</div>`;
      dock = e.rep != null ? `<button class="btn press grow primary" data-a="compris">Continuer</button>` : `<button class="btn press grow" data-a="choix" data-k="-1">Je ne sais pas, montre-moi</button>`;
    } else dock = `<button class="btn press grow primary" data-a="compris">J'ai compris, la suite</button>`;
  } else if (it.kind === "qcm") {
    const [consigne, ...reste] = it.q.split("\n\n");
    main = `<div class="question">${html(consigne)}</div>${reste.length ? `<div class="extrait">${html(reste.join("\n\n"))}</div>` : ""}` + it.opts.map((o, k) => {
      const cls = e.rep == null ? (e.cache?.includes(k) ? "cache" : "") : k === it.good ? "good ok" : k === e.rep ? "bad ko" : "";
      return `<button class="btn press grow opt ${cls}" data-a="choix" data-k="${k}" ${e.rep != null || e.cache?.includes(k) ? "disabled" : ""}><span class="k">${k + 1}</span><span>${html(o)}</span></button>`;
    }).join("");
    if (e.rep != null) {
      const ok = e.rep === it.good;
      main += `<div class="enter feedback ${ok ? "good" : "bad"}">${ok ? "C'est la bonne réponse." : `La bonne réponse était la ${it.good + 1}.`}${it.expl ? `<span class="detail">${html(it.expl, true)}</span>` : ""}</div>`;
      dock = cont();
    } else if (it.opts.length > 2) dock = `<div class="row">${it.c?.formules?.length ? `<button class="btn press grow" data-a="aide">Formules</button>` : ""}<button class="btn press grow" data-a="moitie" ${e.cache ? "disabled" : ""}>Aide : retirer 2 réponses</button></div>`;
  } else if (it.kind === "exo") {
    const x = it.ex;
    if (e.essais == null) { e.essais = 0; }
    main = `<div class="question">${html(x.titre)}</div><div class="extrait">${html(x.q, true)}</div>`;
    const aide = `<button class="btn press grow" data-a="aide">Aide : formules</button>`;
    if (e.fini) {
      main += `<div class="enter feedback ${e.ok ? "good" : "bad"}">${e.ok ? `Juste : ${html(x.num.txt)}.` : x.num ? `La réponse était ${html(x.num.txt)}.` : "Voici la correction pas à pas."}</div>`
        + x.etapes.map((t, k) => `<div class="etape done enter" style="--i:${k + 1}">${html(t, true)}</div>`).join("");
      dock = x.num ? cont() : `<div class="row"><button class="btn press grow" data-a="note" data-n="0">Je ne savais pas</button><button class="btn press grow" data-a="note" data-n="0.5">À moitié</button><button class="btn press grow primary" data-a="note" data-n="1">J'avais juste</button></div>`;
    } else if (x.num) {
      main += `<div class="etape"><div class="lbl">Ta réponse</div><div class="calc-in"><input id="calc-in" inputmode="decimal" autocomplete="off" aria-label="Ta réponse" value="${esc(e.val || "")}"><span class="unit">${esc(x.num.unite)}</span></div></div>`
        + (e.msg ? `<div class="enter feedback bad">${e.msg}</div>` : "");
      dock = `<div class="row">${aide}<button class="btn press grow primary" data-a="verifier-exo">Vérifier</button></div>`;
    } else {
      main += `<div class="etape"><div class="lbl">Cherche sur un brouillon, puis compare avec la correction.</div></div>`;
      dock = `<div class="row">${aide}<button class="btn press grow primary" data-a="voir-exo">Voir la correction</button></div>`;
    }
  } else if (it.kind === "flash" || it.kind === "open") {
    main = `<div class="question">${html(it.q)}</div>`;
    if (e.vu) {
      main += `<div class="answer">${html(it.r, true)}</div>`;
      dock = `<div class="row"><button class="btn" data-a="note" data-n="0">Je ne savais pas</button><button class="btn" data-a="note" data-n="0.5">À moitié</button><button class="btn press grow primary" data-a="note" data-n="1">Je savais</button></div>`;
    } else dock = `<button class="btn press grow primary" data-a="voir">${it.kind === "open" ? "Voir le corrigé" : "Retourner la carte"}</button>`;
  } else if (it.kind === "match") {
    if (!e.g) { e.g = shuffle(it.pairs.map((p, k) => k)); e.d = shuffle(it.pairs.map((p, k) => k)); e.ok = []; e.err = 0; }
    const col = (ordre, side) => ordre.map(k => `<button class="btn press grow ${e.ok.includes(k) ? "done" : ""} ${e.sel === side + k ? "sel" : ""}" data-a="paire" data-s="${side}" data-k="${k}">${html(it.pairs[k][side === "g" ? 0 : 1])}</button>`).join("");
    main = `<div class="question">Touche un mot, puis la définition qui va avec.</div><div class="match"><div class="col">${col(e.g, "g")}</div><div class="col">${col(e.d, "d")}</div></div>`;
    if (e.ok.length === it.pairs.length) {
      main = `<div class="enter feedback ${e.err <= 1 ? "good" : "bad"}">Toutes les paires sont trouvées${e.err ? `, avec ${e.err} erreur${e.err > 1 ? "s" : ""}` : ", sans aucune erreur"}.</div>`
        + it.pairs.map(p => `<div class="etape"><div class="lbl">${html(p[0])}</div>${html(p[1], true)}</div>`).join("");
      dock = cont();
    }
  } else if (it.kind === "calc") {
    const ex = it.ex;
    if (e.step == null) { e.step = 0; e.essais = 0; e.rate = 0; e.hint = false; e.ratees = []; }
    main = `<div class="question">${esc(ex.titre)}</div><div class="donnees">${ex.donnees.map(d => `<span>${html(d, true)}</span>`).join("")}</div>${ex.table ? tableTAJ(ex.v, e.step > 0) : ""}`;
    ex.etapes.forEach((st, k) => {
      if (k > e.step) return;
      if (k < e.step) { const r = e.ratees.includes(k); main += `<div class="etape done"><div class="lbl">${html(st.label)}</div><div class="statut ${r ? "bad" : "good"}">${r ? "Voici la correction" : "Juste"}</div><div>${html(st.detail, true)}</div></div>`; return; }
      if (e.fini) return;
      main += `<div class="etape"><div class="lbl">${html(st.label)}</div>` + (st.choix
        ? st.choix.map((c, j) => `<button class="btn press grow opt" data-a="calc-choix" data-k="${j}"><span class="k">${j + 1}</span><span>${esc(c)}</span></button>`).join("")
        : `<div class="calc-in"><input id="calc-in" inputmode="decimal" autocomplete="off" aria-label="${esc(st.label)}" value="${esc(e.val || "")}"><span class="unit">${esc(st.unite)}</span></div>`)
        + (e.hint && st.formule ? `<div class="hint">${fmath(st.formule)}</div>` : "") + `</div>`;
      if (e.msg) main += `<div class="enter feedback bad">${e.msg}</div>`;
      dock = st.choix ? (st.formule ? `<button class="btn press grow" data-a="indice">Aide : la formule</button>` : "")
        : `<div class="row">${st.formule ? `<button class="btn press grow" data-a="indice">Aide : la formule</button>` : ""}<button class="btn press grow primary" data-a="verifier">Vérifier</button></div>`;
    });
    if (e.fini) {
      main += `<div class="enter feedback ${e.rate ? "bad" : "good"}">${e.rate ? "Exercice terminé. Refais-en un du même type pour ancrer la méthode." : "Exercice réussi sans aide."}</div>` + (window.FIG ? `<div class="reveal">${FIG(ex)}</div>` : "");
      dock = cont();
    }
  }
  const chap = it.tag && it.kind !== "calc" && it.kind !== "exo" ? `<div class="chap">${esc(it.tag)}</div>` : "";
  return { main: main + chap, dock };
}

// ---------- combats de boss : tour par tour, chaque bonne réponse est une attaque ----------
const BS = window.BOSS?.liste || {};
const bossVisibles = () => !!window.COMPTE || !window.PLONGEE_CONFIG?.url; // les profs ne s'affichent qu'aux élèves connectés
const TURBO = 4, PV_JOUEUR = 100;
const ATTAQUES = [
  { id: "bulle", nom: "Bulle rapide", type: "Retenir", deg: 18, pp: 10 },
  { id: "torpille", nom: "Torpille chiffrée", type: "Comprendre", deg: 28, pp: 8 },
  { id: "sonar", nom: "Sonar d'examen", type: "Cas d'élevage", deg: 34, pp: 6 },
  { id: "harpon", nom: "Harpon de calcul", type: "Calcul", deg: 55, pp: 5 },
];
const SPECIAUX = [
  { id: "soin", nom: "Bulle d'O₂", txt: "Rend 35 PV." },
  { id: "bouclier", nom: "Filtre biologique", txt: "Les 2 prochaines attaques du boss font moitié moins mal." },
  { id: "salinite", nom: "Coup de salinité", txt: "Ta prochaine attaque fait double dégâts." },
];
const ETATS = { hamecon: { nom: "Hameçonné", txt: "tu perds 4 PV par tour, une bonne réponse te décroche." },
  equation: { nom: "Équation imposée", txt: "ta prochaine attaque doit être un calcul." },
  aveugle: { nom: "Zéolithe dans l'œil", txt: "les réponses sont floues au début des 2 prochaines questions." },
  gave: { nom: "Gavé", txt: "ta prochaine attaque fait moitié moins de dégâts." } };
const alea = a => a[Math.floor(Math.random() * a.length)];
const matiereDe = wid => wid === "tout" ? alea(ORDRE) : wid; // le boss final pioche dans les trois matières
// questions déjà posées pendant le quiz, le combat ou le raid en cours : jamais deux fois la même
let vus = new Set();
function questionCombat(w, k) {
  for (let essai = 0; essai < 8; essai++) {
    const it = questionUne(w, k), id = it && it.kind !== "calc" && (it.key || it.q);
    if (!id || !vus.has(id)) { if (id) vus.add(id); return it; }
  }
  return questionUne(w, k);
}
function questionUne(w, k) {
  const wid = matiereDe(w), chs = shuffle(chapitres(wid)), def = () => choisir(candidats(wid, "def"), 1, vus)[0];
  const banq = niv => choisir(candidats(wid, "banque:" + niv), 1, vus)[0];
  if (k === 0) return banq("retenir") || def();
  if (k === 1) { const b = banq("comprendre"); if (b) return b; for (const c of chs) { const t = chiffres(wid, c, 1)[0]; if (t) return t; } return def(); }
  if (k === 2) return (Math.random() < 0.7 && banq("appliquer")) || choisir(candidats(wid, "qcm"), 1, vus)[0] || banq("appliquer") || def();
  const exos = chs.flatMap(c => (c.exos || []).map((x, i) => x.num ? exo(wid, c, i) : null)).filter(Boolean);
  return (exos.length && Math.random() < 0.4 ? alea(exos) : calc(wid)) || (exos.length ? alea(exos) : def());
}
function lancerCombat(id) {
  const B = BR(id); if (!B || B.bientot || !bossOuvert(B.chef || id)) return; // un mini-boss s'ouvre avec son chef
  vus = new Set();
  seance = { titre: B.nom, items: [], i: 0, pts: 0, max: 0, combo: 0, perles: 0, t0: Date.now(), etat: {}, wid: B.matiere,
    combat: { id, pv: B.pv, joueur: PV_JOUEUR, turbo: 0, phase: 0, tour: 0, etats: {}, pp: ATTAQUES.map(a => a.pp), boost: 1, bouclier: 0, mode: "menu", msg: B.intro, fx: { intro: true },
      humeur: B.humeurs ? alea(B.humeurs) : null } };
  ecran = "seance"; modal = false; render(true);
}
const phaseDe = (B, pv) => B.phases.reduce((p, ph, k) => pv / B.pv <= ph.seuil ? k : p, 0);
function attaquer(k) {
  const C = seance.combat; if (C.mode !== "menu" || C.pp[k] <= 0 || (C.etats.equation && k !== 3)) return;
  const it = questionCombat(seance.wid, k); if (!it) return;
  C.pp[k]--; it.attaque = k; seance.items.push(it); seance.i = seance.items.length - 1; seance.etat = {};
  if (C.etats.aveugle) { seance.etat.flou = true; if (!--C.etats.aveugle) delete C.etats.aveugle; }
  C.mode = "question"; C.t0 = Date.now(); C.msg = `${ATTAQUES[k].nom} : réponds juste pour toucher. Réponds vite pour un coup critique.`;
  sfx("choix"); render(true);
}
function special(id) {
  const C = seance.combat; if (C.turbo < TURBO) return;
  C.turbo = 0; C.mode = "menu";
  if (id === "soin") { const de = C.joueur; C.joueur = Math.min(PV_JOUEUR, C.joueur + 35); C.fx = { soin: true, deJ: de }; C.msg = `Bulle d'O₂ : tu récupères ${C.joueur - de} PV.`; }
  if (id === "bouclier") { C.bouclier = 2; C.fx = { bouclier: true }; C.msg = "Filtre biologique activé : les 2 prochaines attaques du boss sont amorties."; }
  if (id === "salinite") { C.boost = 2; C.fx = { boost: true }; C.msg = "Coup de salinité chargé : ta prochaine attaque fera double dégâts."; }
  sfx("turbo"); render();
}
function resoudre(ok) {
  const s = seance, C = s.combat, B = BR(C.id), it = s.items[s.i], A = ATTAQUES[it.attaque], msg = [], fx = {}, hum = C.humeur?.id;
  if (it.attaque === 3) delete C.etats.equation;
  const accroche = C.etats.hamecon;
  if (ok > 0) {
    const eclair = ok === 1 && it.kind === "qcm" && !s.etat.flou && Date.now() - C.t0 < 8000;
    const gave = C.etats.gave ? 0.5 : 1; delete C.etats.gave;
    const d = Math.round(A.deg * ok * C.boost * gave * (eclair ? 1.5 : 1) * (0.9 + Math.random() * 0.2));
    fx.j = { a: A.id, d, crit: eclair, x2: C.boost > 1, de: C.pv }; C.pv = Math.max(0, C.pv - d); C.boost = 1;
    C.turbo = Math.min(TURBO, C.turbo + 1);
    msg.push(`${A.nom} touche${eclair ? " avec un coup critique" : ""} : ${d} dégâts${gave < 1 ? " (tu es gavé, moitié moins)" : ""}.`);
    if (accroche) { delete C.etats.hamecon; msg.push("Tu te décroches de l'hameçon."); }
    // Balmer : une seule fois, il tient à 1 PV et met tout le monde à 1 PV avec un retour d'eau
    if (C.pv <= 0 && B.dernierSouffle && !C.souffle) {
      C.souffle = true; C.pv = 1; fx.eau = { deJ: C.joueur }; C.joueur = 1; msg.push(B.souffle);
      C.fx = fx; C.msg = msg.join(" "); C.tour++; return;
    }
  } else msg.push(`${A.nom} rate sa cible.`);
  const ph = phaseDe(B, C.pv);
  if (C.pv > 0 && ph > C.phase) { C.phase = ph; fx.phase = true; msg.push(B.phases[ph].cri); }
  if (C.pv > 0) {
    const P = B.phases[C.phase].attaques, lourdes = P.filter(a => a.lourde), legeres = P.filter(a => !a.lourde);
    const a = ok < 1 && lourdes.length && Math.random() < 0.7 ? alea(lourdes) : alea(legeres.length ? legeres : P);
    let d = (a.deg[0] + Math.random() * (a.deg[1] - a.deg[0])) * (B.force || 1) * (ok === 1 ? 0.5 : ok ? 0.75 : 1) * (hum === "colere" ? 1.3 : 1);
    if (C.bouclier) { d *= 0.5; C.bouclier--; }
    if (C.etats.hamecon && accroche) { d += 4; C.etats.hamecon--; if (!C.etats.hamecon) delete C.etats.hamecon; }
    d = Math.round(d);
    const coups = a.coups || 1;
    fx.b = { a, d, de: C.joueur, coups, eq: a.fx === "equations" ? equationsDe(B.matiere) : a.fx === "tempete" ? shuffle(B.emotions).slice(0, 3) : null };
    C.joueur = Math.max(0, C.joueur - d);
    msg.push(`${B.court} lance ${a.nom}${coups > 1 ? ` (${coups} coups)` : ""} : tu perds ${d} PV${ok === 1 ? ", à moitié esquivé" : ""}.`);
    if (a.soin) { const avant = C.pv; C.pv = Math.min(B.pv, C.pv + a.soin); fx.soinB = C.pv - avant; msg.push(`${B.court} se ressert et regagne ${fx.soinB} PV.`); }
    if (hum === "joie" && ok < 1) { const avant = C.pv; C.pv = Math.min(B.pv, C.pv + 12); fx.soinB = (fx.soinB || 0) + C.pv - avant; msg.push(`Ta bourde le met en joie : +${C.pv - avant} PV.`); }
    if (hum === "melancolie" && C.turbo) { C.turbo = Math.max(0, C.turbo - 2); msg.push("Sa mélancolie vide ton Turbo."); }
    if (a.etat && C.joueur > 0 && !C.etats[a.etat.id] && Math.random() < a.etat.p) { C.etats[a.etat.id] = { hamecon: 3, aveugle: 2 }[a.etat.id] || 1; msg.push(`${ETATS[a.etat.id].nom} : ${ETATS[a.etat.id].txt}`); }
  }
  C.fx = fx; C.msg = msg.join(" "); C.tour++;
}
function equationsDe(wid) { // de vraies formules du cours, qui volent vers le joueur
  const l = (wid === "tout" ? ORDRE : [wid]).flatMap(w => W[w].chapitres).flatMap(c => (c.formules || []).flatMap(f => f.lignes)).flatMap(t => t.match(/\$\$?[^$]+\$\$?/g) || [])
    .flatMap(t => t.replace(/\$/g, "").split("\\qquad")).map(t => t.trim()).filter(t => t.includes("=") && t.length < 70).map(t => "$" + t + "$");
  return shuffle(l).slice(0, 3);
}
function combatSuite() {
  const s = seance, C = s.combat, B = BR(C.id);
  if (C.pv <= 0) return finCombat(true);
  if (C.joueur <= 0) return finCombat(false);
  C.mode = "menu"; s.etat = {}; C.fx = null;
  if (B.humeurs) { C.humeur = alea(B.humeurs); }
  if (C.pp.every(p => p <= 0)) { C.pp = ATTAQUES.map(a => a.pp); C.msg = "Réserves vides : le sous-marin recharge toutes ses attaques."; }
  else C.msg = `Que fait ton sous-marin ?${C.etats.equation ? ` ${B.court} t'impose un calcul.` : ""}${C.humeur ? ` ${B.court} est ${C.humeur.nom.toLowerCase()} : ${C.humeur.txt}.` : ""}${C.souffle && C.pv === 1 ? " Tout se joue sur cette réponse." : ""}`;
  render(true);
}
// l'arène se débloque dans l'ordre : il faut battre le boss précédent
const bossOuvert = id => S.set.libre || BS[id].rang === 1 || Object.entries(BS).some(([k, b]) => b.rang === BS[id].rang - 1 && S.boss[k]?.v);
function finCombat(victoire) {
  const s = seance, C = s.combat, B = BR(C.id), r = S.boss[C.id] || (S.boss[C.id] = { v: 0, essais: 0 });
  r.essais++; C.mode = victoire ? "victoire" : "defaite"; C.fx = { fin: true };
  if (victoire) { const p = B.chef ? (r.v ? 10 : 50) : r.v ? 25 : 120; r.v++; r.best = Math.max(r.best || 0, C.joueur); S.perles += p; C.gain = p; C.msg = B.victoire; }
  else C.msg = B.defaite;
  const d = today(); if (S.last !== d) { S.streak = S.last === addDays(d, -1) ? S.streak + 1 : 1; S.last = d; }
  save(); sfx(victoire ? "victoire" : "defaite"); render(true);
}

// sons 8 bits : ondes carrées et dents de scie
function sfx(nom, delai = 0) {
  if (!S.set.son) return;
  const seq = { choix: [[520, 0.05]], tir: [[440, 0.05], [660, 0.05], [880, 0.08]], touche: [[180, 0.06], [120, 0.1]], eclair: [[1200, 0.04], [300, 0.08], [900, 0.04], [200, 0.12]],
    turbo: [[392, 0.07], [523, 0.07], [659, 0.07], [784, 0.14]], victoire: [[523, 0.1], [659, 0.1], [784, 0.1], [1046, 0.3]], defaite: [[392, 0.16], [330, 0.16], [262, 0.16], [196, 0.4]], phase: [[110, 0.3], [98, 0.4]] }[nom];
  try {
    actx = actx || new AudioContext();
    let t = actx.currentTime + delai / 1000;
    seq.forEach(([fq, d]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = nom === "eclair" || nom === "phase" ? "sawtooth" : "square"; o.frequency.value = fq;
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02); t += d;
    });
  } catch (e) { /* pas de son */ }
}

// ---------- écran : l'arène (choix du boss) ----------
function vArene() {
  const vis = bossVisibles();
  const liste = Object.entries(BS).sort((a, b) => a[1].rang - b[1].rang).map(([id, B], i) => {
    const r = S.boss[id], ouv = bossOuvert(id), pret = vis && !B.bientot && ouv, f = vis && BOSS.feuille(id, 0);
    const avant = Object.values(BS).find(b => b.rang === B.rang - 1), mat = B.matiere === "tout" ? "Toutes les matières" : W[B.matiere].nom;
    const mid = miniDe(id), M = MINI[mid];
    const mf = M ? `<button class="boss-fiche mini press grow enter" style="--i:${i + 2}" data-a="combat" data-v="${mid}" ${pret ? "" : "disabled"}>
      <span class="portrait ${ouv ? "" : "ferme"} ${M.nb ? "nb" : ""}">${vis ? `<span class="spr" style="background-image:url(${BOSS.feuille(mid, 0)})"></span>` : `<span class="mystere">?</span>`}</span>
      <span class="bf-txt"><b>${vis ? esc(M.nom) : "Mini-boss masqué"}</b><span>${vis ? esc(M.desc) : "Connecte-toi pour voir ce mini-boss."}</span>
      <span class="bf-meta">Mini-boss · ${mat} · ${M.pv} PV${S.boss[mid]?.v ? ` · vaincu ${S.boss[mid].v} fois` : ""}</span></span></button>` : "";
    return mf + `<button class="boss-fiche press grow enter" style="--i:${i + 2}" data-a="combat" data-v="${id}" ${pret ? "" : "disabled"}>
      <span class="portrait ${ouv ? "" : "ferme"} ${B.nb ? "nb" : ""}">${f ? `<span class="spr" style="background-image:url(${f})"></span>` : `<span class="mystere">?</span>`}</span>
      <span class="bf-txt"><b>${vis ? esc(B.nom) : "Boss masqué"}</b>${vis ? `<span class="alias">alias ${esc(B.prof)}</span>` : ""}<span>${vis ? esc(B.desc) : "Connecte-toi pour voir ce boss."}</span>
      <span class="bf-meta">${B.bientot ? "Bientôt dans l'arène" : !ouv ? `Bats d'abord ${esc(avant.nom)} pour l'affronter` : `${mat} · ${B.pv} PV · ${B.phases.length} phases`}${r?.v ? ` · vaincu ${r.v} fois` : ""}</span></span></button>`;
  }).join("");
  return { main: `${hud()}<h1 class="reveal">L'arène</h1>
    <p class="enter" style="--i:1">Chaque bonne réponse est une attaque : plus la question est dure, plus elle frappe fort. Une mauvaise réponse laisse le boss frapper de toutes ses forces. Chaque boss a un mini-boss pour s'entraîner avant lui.</p>
    <section class="bloc-raid enter" style="--i:2"><div><h2>Jouer en groupe</h2><p>Ouvre un salon ou rejoins celui d'un camarade : toute l'équipe affronte le même boss, en temps réel, chacun depuis son téléphone.</p></div>
      <button class="btn primary press grow" data-a="raid">Voir les salons</button></section>
    <h2 class="enter" style="--i:3">En solo</h2>
    <div class="boss-liste">${liste}</div>`, nav: nav("arene") };
}

// ---------- écran : le combat ----------
function vCombat() {
  const s = seance, C = s.combat, B = BR(C.id), fx = C.fx || {}; C.fx = null;
  const fini = C.mode === "victoire" || C.mode === "defaite";
  const pctB = 100 * C.pv / B.pv, pctJ = 100 * C.joueur / PV_JOUEUR;
  const deB = fx.j ? 100 * fx.j.de / B.pv : pctB, deJ = fx.b ? 100 * fx.b.de / PV_JOUEUR : fx.eau ? 100 * fx.eau.deJ / PV_JOUEUR : fx.soin ? 100 * fx.deJ / PV_JOUEUR : pctJ;
  const barre = (de, a, delai) => `<div class="pv"><i style="--de:${de}%;--a:${a}%;--delai:${delai}ms"></i></div>`;
  const sk = ART.SKINS.find(k => k.id === S.skin) || ART.SKINS[0];
  const T0 = 0, T_TOUCHE = 500, T_RIPOSTE = 1100, T_DEGAT = 1650;
  let effets = "";
  if (fx.j) {
    effets += `<div class="tir t-${fx.j.a}">${Array.from({ length: fx.j.a === "bulle" ? 4 : fx.j.a === "sonar" ? 3 : 1 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div>`
      + `<div class="degat sur-boss">−${fx.j.d}${fx.j.crit ? "<small>Critique</small>" : fx.j.x2 ? "<small>Salinité ×2</small>" : ""}</div>`;
    sfx("tir", T0); sfx("touche", T_TOUCHE);
  }
  if (fx.b) {
    const a = fx.b.a;
    if (a.fx === "eclair") effets += `<svg class="eclair-fx" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="112,30 98,42 104,46 84,56 90,60 66,68 72,72 42,80"/><polyline class="coeur" points="112,30 98,42 104,46 84,56 90,60 66,68 72,72 42,80"/></svg>`
      + [0, 1, 2].map(k => `<img class="proj-b" style="--k:${k}" src="${BOSS.sprite("leurre")}" alt="">`).join("");
    if (a.fx === "perche") effets += `<img class="proj-b tourne" src="${BOSS.sprite("perchette")}" alt="">`;
    if (a.fx === "equations") effets += (fx.b.eq.length ? fx.b.eq : ["IC = A/ΔB"]).map((t, k) => `<span class="proj-b eq" style="--k:${k}">${html(t)}</span>`).join("");
    const vol = { zeolithe: ["zeolithe", "zeolithe", "zeolithe"], gouttes: ["goutte", "goutte", "goutte", "goutte"], bars: ["bar", "bar", "bar"], dorades: ["dorade", "dorade", "dorade"],
      bancs: ["bar", "dorade", "bar", "dorade"], granules: ["granules", "granules", "granules", "granules"], polypteres: Array(Math.min(5, fx.b.coups + 1)).fill("polyptere") }[a.fx];
    if (vol) effets += vol.map((n, k) => `<img class="proj-b p-${n}" style="--k:${k}" src="${BOSS.sprite(n)}" alt="">`).join("");
    if (a.fx === "tempete") effets += `<div class="pluie"></div>` + fx.b.eq.map((t, k) => `<span class="proj-b eq emo" style="--k:${k}">${esc(t)}</span>`).join("");
    effets += `<div class="degat sur-joueur">−${fx.b.d}</div>`;
    sfx(a.fx === "eclair" ? "eclair" : "tir", T_RIPOSTE); sfx("touche", T_DEGAT);
  }
  if (fx.phase) { effets += `<div class="eclat-phase"></div>`; sfx("phase", 700); }
  if (fx.eau) { effets += `<div class="vague-eau"></div><div class="degat sur-joueur eau">1 PV</div>`; sfx("phase", 900); }
  if (fx.soinB) effets += `<div class="degat soin sur-boss plus-tard">+${fx.soinB}</div>`;
  if (fx.soin) effets += `<div class="degat soin sur-joueur tout-de-suite">+${C.joueur - fx.deJ}</div>`;
  if (fx.bouclier || fx.boost) effets += `<div class="aura-j ${fx.boost ? "boost" : ""}"></div>`;
  const ko = C.mode === "victoire";
  const arene = `<div class="arene ${fx.intro ? "intro" : ""} ${B.nb && C.mode !== "victoire" ? "nb" : ""}" style="background-image:url(${BOSS.fond(B.arene)})">
    <div class="combattant boss ${fx.j ? "touche" : ""} ${fx.b ? "riposte" : ""} ${ko ? "parti" : C.pv <= 0 ? "vaincu" : ""}"><div class="spr" style="background-image:url(${BOSS.feuille(C.id, C.phase)})"></div></div>
    <div class="combattant joueur ${fx.b ? "touche-j" : ""} ${fx.j ? "tire" : ""} ${C.mode === "defaite" ? "parti" : C.joueur <= 0 ? "vaincu" : ""} ${C.bouclier ? "protege" : ""}"><img src="${BOSS.sousMarin(sk)}" alt="Ton sous-marin"></div>
    <div class="carte-pv c-boss"><b>${esc(B.nom)}</b><small>${B.chef ? "Mini-boss" : `Phase ${C.phase + 1} sur ${B.phases.length}`}${C.humeur ? ` · ${C.humeur.nom}` : ""}</small>${barre(deB, pctB, T_TOUCHE)}<small><b class="nb">${C.pv}</b> / ${B.pv} PV</small></div>
    <div class="carte-pv c-joueur"><b>${esc(window.COMPTE?.pseudo || "Ton sous-marin")}</b>${barre(deJ, pctJ, fx.b ? T_DEGAT : 0)}<small><b class="nb">${C.joueur}</b> / ${PV_JOUEUR} PV</small>
      <div class="turbo ${C.turbo >= TURBO ? "pret" : ""}" aria-label="Turbo ${C.turbo} sur ${TURBO}"><span>Turbo</span>${Array.from({ length: TURBO }, (_, k) => `<i class="${k < C.turbo ? "plein" : ""}"></i>`).join("")}</div></div>
    ${effets}</div>`;
  const etats = Object.keys(C.etats).map(k => `${ETATS[k].nom}${k === "hamecon" || k === "aveugle" ? ` (${C.etats[k]})` : ""}`);
  if (C.bouclier) etats.push(`Filtre biologique (${C.bouclier})`);
  if (C.boost > 1) etats.push("Salinité ×2 prête");
  const dialogue = `<div class="dialogue enter" style="--i:1">${html(C.msg)}${etats.length ? `<span class="etats">${etats.join(" · ")}</span>` : ""}</div>`;
  const top = `<div class="top"><button class="icon-btn press grow" data-a="quitter" aria-label="Quitter le combat">${ICON.fermer}</button>
    <div class="titre-combat">${esc(B.nom)}<span>Tour ${C.tour + 1}</span></div><button class="icon-btn press grow" data-a="lire" aria-label="Lire à voix haute">${ICON.son}</button></div>`;
  let main = top + arene, dock = "";
  if (C.mode === "menu") {
    main += dialogue;
    dock = `<div class="attaques">${ATTAQUES.map((a, k) => {
      const off = C.pp[k] <= 0 || (C.etats.equation && k !== 3);
      return `<button class="btn press grow att" data-a="attaque" data-k="${k}" ${off ? "disabled" : ""}><b>${a.nom}</b><span>${a.type} · ${a.deg} dégâts · ${C.pp[k]}/${a.pp}</span></button>`;
    }).join("")}</div>${C.turbo >= TURBO ? `<button class="btn primary press grow turbo-btn" data-a="turbo">Turbo chargé : choisir un pouvoir</button>` : ""}`;
  } else if (C.mode === "turbo") {
    main += dialogue;
    dock = SPECIAUX.map(p => `<button class="btn press grow att" data-a="special" data-v="${p.id}"><b>${p.nom}</b><span>${p.txt}</span></button>`).join("") + `<button class="btn press grow" data-a="retour-menu">Garder le turbo pour plus tard</button>`;
  } else if (C.mode === "question") {
    const q = corpsItem();
    main += (s.etat.rep != null || s.etat.fini || s.items[s.i].kind === "calc" && s.etat.fini ? dialogue : "") + `<div class="enter ${s.etat.flou && s.etat.rep == null ? "flou" : ""}" id="it" style="--i:2">${q.main}</div>`;
    dock = q.dock;
  } else {
    main += `<section class="fin-combat"><h1 class="reveal">${ko ? "Victoire" : "Ton sous-marin est hors combat"}</h1>${dialogue}
      ${ko ? `<div class="gains enter" style="--i:3"><span>${ART.perle(30)}<b>+${C.gain}</b> perles</span></div>` : `<p class="muted enter" style="--i:3">Les questions ratées reviendront dans tes révisions. Astuce : garde le Turbo pour une Bulle d'O₂ quand tes PV passent sous 30.</p>`}</section>`;
    dock = `<div class="row"><button class="btn press grow" data-a="nav" data-v="arene">Retour à l'arène</button><button class="btn primary press grow" data-a="rejouer">${ko ? "Rejouer" : "Retenter"}</button></div>`;
  }
  return { main, dock };
}

// ---------- raids à plusieurs : l'hôte fait autorité, les autres envoient leurs coups ----------
// L'hôte tient l'état (PV du boss et de chaque joueur) et le diffuse ; le boss frappe sur un minuteur.
let raid = null;
// le raid se joue en deux manches : le mini-boss lieutenant, puis son chef
const MINI = window.BOSS?.minis || {};
const BR = id => BS[id] || MINI[id];
const miniDe = chef => Object.keys(MINI).find(k => MINI[k].chef === chef);
const pvRaid = (B, n) => Math.round(B.pv * (0.5 + 0.6 * n));
const LETTRES = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const idOnglet = () => sessionStorage.getItem("plongee-id") || (sessionStorage.setItem("plongee-id", Math.random().toString(36).slice(2, 10)), sessionStorage.getItem("plongee-id"));
// un joueur par onglet : le même compte sur le téléphone et l'ordinateur compte pour deux
const monId = () => (window.COMPTE?.id ? window.COMPTE.id.slice(0, 8) + "-" : "") + idOnglet();
const monPseudo = () => window.COMPTE?.pseudo || sessionStorage.getItem("plongee-pseudo") || "Plongeur " + monId().slice(0, 3).toUpperCase();
const lirePseudo = () => { const ps = document.getElementById("pseudo-raid")?.value.trim(); if (ps) sessionStorage.setItem("plongee-pseudo", ps.slice(0, 20)); };
const RAID_SPECIAUX = [
  { id: "soin", nom: "Bulle d'O₂ d'équipe", txt: "Toute l'équipe regagne 20 PV." },
  { id: "bouclier", nom: "Filtre biologique d'équipe", txt: "Les 2 prochaines attaques du boss font moitié moins mal à tout le monde." },
  { id: "reanimer", nom: "Réanimer", txt: "Un coéquipier hors combat revient avec 30 PV." },
  { id: "salinite", nom: "Coup de salinité", txt: "Ta prochaine attaque fait double dégâts." },
];
// image du sous-marin d'un joueur : sa photo pixelisée envoyée avec lui (vérifiée), sinon son skin
const IMG_OK = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
function imgJoueur(j) {
  if (j.img && IMG_OK.test(j.img) && j.img.length < 20000) return j.img;
  const sk = j.skin === "photo" ? ART.SKINS[0] : ART.SKINS.find(k => k.id === j.skin) || ART.SKINS[0];
  return BOSS.sousMarin(sk);
}
const intervalle = E => [10000, 8000, 6500][E.phase] / (BR(E.boss).force || 1);

// hall : chaque hôte s'y annonce tant que son salon attend des joueurs ; les autres voient la liste et rejoignent d'un clic
function fermerHall() { raid?.hall?.fermer(); if (raid) { raid.hall = null; raid.salons = []; } }
function ouvrirHall() {
  if (raid.hall) return;
  raid.salons = [];
  raid.hall = RESEAU.salon("HALL", { id: monId() + "-v" }, { message() {}, membres: l => {
    if (!raid) return; raid.salons = l.filter(x => x.code && x.code !== raid.code);
    const el = document.getElementById("salons-ouverts"); if (el) el.innerHTML = listeSalons();
  } });
}
function listeSalons() {
  if (!raid?.salons?.length) return `<p class="muted">Aucun salon ouvert pour l'instant. Ouvre le tien plus bas, ou attends qu'un camarade en ouvre un.</p>`;
  return raid.salons.map((x, i) => { const B = BR(x.boss); return `<button class="boss-fiche press grow enter" style="--i:${i}" data-a="raid-join" data-v="${esc(x.code)}">
    <span class="portrait ${B?.nb ? "nb" : ""}">${B ? `<span class="spr" style="background-image:url(${BOSS.feuille(x.boss, 0)})"></span>` : ""}</span>
    <span class="bf-txt"><b>${esc(B?.nom || "Boss")}</b><span>Salon de ${esc(x.pseudo || "un plongeur")} · ${x.n || 1} joueur${(x.n || 1) > 1 ? "s" : ""} · code ${esc(x.code)}</span></span></button>`; }).join("");
}
function ouvrirRaid() { fermerHall(); raid = { vue: "accueil", msg: "" }; aller("raid"); }
function connecter(code, hote, boss) {
  const moi = { id: monId(), pseudo: monPseudo(), skin: S.skin, hote, img: S.skin === "photo" && S.photo ? BOSS.sousMarin(ART.SKINS.find(k => k.id === "photo")) : null };
  fermerHall();
  raid = { vue: "salon", code, hote, boss, moi, membres: [], journal: [], etat: null, msg: "", t0: Date.now() };
  if (hote) raid.annonce = RESEAU.salon("HALL", { id: moi.id + "-h", code, boss, pseudo: moi.pseudo, n: 1 }, { message() {}, membres() {} });
  raid.reseau = RESEAU.salon(code, moi, { message: recevoir, membres: m => { raid && majMembres(m); } });
  if (!hote) setTimeout(() => { if (raid && raid.code === code && !raid.boss) { raid.msg = `Aucun salon ouvert avec le code ${code}.`; raid.reseau.fermer(); raid.vue = "accueil"; render(); } }, 7000);
  render(true);
}
function quitterRaid() {
  window.speechSynthesis?.cancel();
  if (raid) { clearInterval(raid.tic); raid.reseau?.fermer(); raid.annonce?.fermer(); fermerHall(); }
  raid = null; seance = null; aller("arene");
}
function majMembres(liste) {
  raid.membres = liste;
  raid.annonce?.maj({ n: liste.length || 1 });
  if (raid.hote) {
    raid.reseau?.envoyer("salon", { boss: raid.boss });
    const E = raid.etat;
    if (E && !E.fin) { // arrivées et départs pendant le combat
      liste.forEach(m => { if (!E.joueurs[m.id]) { E.joueurs[m.id] = { pseudo: m.pseudo, skin: m.skin, img: m.img, pv: PV_JOUEUR }; E.journal.push(`${m.pseudo} rejoint le raid en renfort.`); } });
      Object.keys(E.joueurs).forEach(id => { if (!liste.some(m => m.id === id)) { E.journal.push(`${E.joueurs[id].pseudo} a quitté le raid.`); delete E.joueurs[id]; } });
      diffuser({});
    }
  } else if (raid.etat && !raid.etat.fin && !liste.some(m => m.hote)) {
    raid.perdu = true; raid.msgFin = "L'hôte a quitté le raid : le combat s'arrête.";
    seance && (seance.rc.mode = "fin"); render(true); return;
  }
  if (raid.vue === "salon" || ecran === "raid") render();
}

// ---------- côté hôte ----------
function lancerRaid() {
  if (!raid?.hote) return;
  raid.annonce?.fermer(); raid.annonce = null; // salon lancé : il disparaît du hall
  const mini = miniDe(raid.boss), B = BR(mini || raid.boss), n = raid.membres.length || 1, pv = pvRaid(B, n);
  const E = raid.etat = { boss: mini || raid.boss, chef: raid.boss, manche: mini ? 1 : 0, pv, pvMax: pv, phase: 0, souffle: false, bouclier: 0, nAtt: 0, humeur: B.humeurs ? alea(B.humeurs) : null,
    joueurs: Object.fromEntries((raid.membres.length ? raid.membres : [raid.moi]).map(m => [m.id, { pseudo: m.pseudo, skin: m.skin, img: m.img, pv: PV_JOUEUR }])),
    journal: [B.intro + ` Équipe de ${n} : ${pv} PV à abattre.`], fin: null };
  E.prochaine = Date.now() + intervalle(E) + 3000;
  raid.tic = setInterval(hoteTic, 400);
  diffuser({ intro: true });
}
function hoteTic() {
  const E = raid?.etat; if (!E || E.fin) return clearInterval(raid?.tic);
  if (Date.now() < E.prochaine) return;
  E.nAtt++;
  const vivants = Object.keys(E.joueurs).filter(id => E.joueurs[id].pv > 0);
  const zone = E.nAtt % 3 === 0 && vivants.length > 1; // une attaque sur trois touche toute l'équipe
  bossFrappe(zone ? vivants : [alea(vivants)], false, zone);
}
function bossFrappe(cibles, lourde, zone) {
  const E = raid.etat, B = BR(E.boss); if (!cibles.length || !cibles[0]) return;
  const P = B.phases[E.phase].attaques, lourdes = P.filter(a => a.lourde);
  const a = lourde && lourdes.length ? alea(lourdes) : alea(P);
  if (B.humeurs) E.humeur = alea(B.humeurs);
  const fx = { boss: { a: { nom: a.nom, fx: a.fx }, cibles, d: {}, coups: a.coups || 1, eq: a.fx === "equations" ? equationsDe(B.matiere) : a.fx === "tempete" ? shuffle(B.emotions).slice(0, 3) : null, etats: {} } };
  const noms = [];
  cibles.forEach(id => {
    const j = E.joueurs[id]; if (!j || j.pv <= 0) return;
    let d = (a.deg[0] + Math.random() * (a.deg[1] - a.deg[0])) * (B.force || 1) * (zone ? 0.6 : 1) * (E.humeur?.id === "colere" ? 1.3 : 1);
    if (E.bouclier) d *= 0.5;
    if (j.hamecon) { d += 4; j.hamecon--; }
    d = Math.round(d); j.pv = Math.max(0, j.pv - d); fx.boss.d[id] = d; noms.push(`${j.pseudo} −${d}`);
    if (a.etat && Math.random() < a.etat.p) { if (a.etat.id === "hamecon") j.hamecon = 3; else fx.boss.etats[id] = a.etat.id; }
    if (j.pv <= 0) E.journal.push(`${j.pseudo} est hors combat. Un coéquipier peut le réanimer avec le Turbo.`);
  });
  if (E.bouclier) E.bouclier--;
  E.journal.push(`${B.court} lance ${a.nom}${zone ? " sur toute l'équipe" : ""} : ${noms.join(", ")}.`);
  if (a.soin) { const av = E.pv; E.pv = Math.min(E.pvMax, E.pv + a.soin * 2); fx.soinB = E.pv - av; E.journal.push(`${B.court} se ressert : +${fx.soinB} PV.`); }
  if (E.humeur?.id === "melancolie") fx.drain = cibles;
  if (Object.values(E.joueurs).every(j => j.pv <= 0)) { E.fin = "defaite"; E.journal.push(B.defaite); }
  E.prochaine = Date.now() + intervalle(E);
  diffuser(fx);
}
function hoteRecoit(m) {
  const E = raid?.etat; if (!E || E.fin) return;
  const B = BR(E.boss), j = E.joueurs[m.de]; if (!j) return;
  const fx = {};
  if (m.t === "coup" && j.pv > 0) {
    E.pv = Math.max(0, E.pv - m.d.d); j.hamecon = 0;
    fx.coup = { qui: m.de, d: m.d.d, a: m.d.a, crit: m.d.crit };
    E.journal.push(`${j.pseudo} : ${m.d.nom}, ${m.d.d} dégâts${m.d.crit ? " (critique)" : ""}.`);
    if (E.pv <= 0 && B.dernierSouffle && !E.souffle) {
      E.souffle = true; E.pv = 1; fx.eau = true;
      Object.values(E.joueurs).forEach(x => { if (x.pv > 1) x.pv = 1; });
      E.journal.push(B.souffle.replace("ton attaque", `l'attaque de ${j.pseudo}`));
    }
    const ph = phaseDe({ ...B, pv: E.pvMax }, E.pv);
    if (E.pv > 0 && ph > E.phase) { E.phase = ph; fx.phase = true; E.journal.push(B.phases[ph].cri); E.prochaine = Math.min(E.prochaine, Date.now() + intervalle(E)); }
    if (E.pv <= 0 && E.boss !== E.chef) mancheSuivante(E, fx);
    else if (E.pv <= 0) { E.fin = "victoire"; E.journal.push(B.victoire); }
    return diffuser(fx);
  }
  if (m.t === "rate" && j.pv > 0) { // une erreur : le boss riposte tout de suite sur ce joueur
    if (E.humeur?.id === "joie") { E.pv = Math.min(E.pvMax, E.pv + 12); E.journal.push(`${B.court} rit de la bourde de ${j.pseudo} : +12 PV.`); }
    return bossFrappe([m.de], true, false);
  }
  if (m.t === "special") {
    const id = m.d.id;
    if (id === "soin") { Object.values(E.joueurs).forEach(x => { if (x.pv > 0) x.pv = Math.min(PV_JOUEUR, x.pv + 20); }); E.journal.push(`${j.pseudo} lance une Bulle d'O₂ : toute l'équipe regagne 20 PV.`); fx.soinEq = true; }
    if (id === "bouclier") { E.bouclier = 2; E.journal.push(`${j.pseudo} active un Filtre biologique d'équipe.`); fx.bouclier = true; }
    if (id === "reanimer") { const k = Object.keys(E.joueurs).find(k => E.joueurs[k].pv <= 0); if (k) { E.joueurs[k].pv = 30; E.journal.push(`${j.pseudo} réanime ${E.joueurs[k].pseudo} (30 PV).`); fx.reanime = k; } }
    return diffuser(fx);
  }
}
function mancheSuivante(E, fx) { // mini-boss battu : son chef entre, l'équipe souffle un peu
  const C = BS[E.chef];
  E.journal.push(BR(E.boss).victoire);
  Object.assign(E, { boss: E.chef, manche: 2, pv: pvRaid(C, Object.keys(E.joueurs).length), phase: 0, bouclier: 0, souffle: false, humeur: C.humeurs ? alea(C.humeurs) : null });
  E.pvMax = E.pv;
  Object.values(E.joueurs).forEach(x => { x.pv = x.pv > 0 ? Math.min(PV_JOUEUR, x.pv + 25) : 30; x.hamecon = 0; });
  E.journal.push(`L'équipe reprend son souffle : +25 PV, les hors combat reviennent avec 30 PV. ${C.intro}`);
  E.prochaine = Date.now() + intervalle(E) + 3000;
  fx.intro = true; fx.manche = true;
}
function diffuser(fx) {
  const E = raid.etat; E.journal = E.journal.slice(-6);
  const paquet = { E: { ...E, reste: E.prochaine - Date.now() }, fx };
  raid.reseau.envoyer("etat", paquet);
  appliquer(paquet);
}

// ---------- côté joueur ----------
function recevoir(m) {
  if (!raid) return;
  if (m.t === "salon" && !raid.hote) { if (!raid.boss) { raid.boss = m.d.boss; render(); } return; }
  if (m.t === "etat" && !raid.hote) return appliquer(m.d);
  if (raid.hote && ["coup", "rate", "special"].includes(m.t)) hoteRecoit(m);
}
function appliquer({ E, fx }) {
  const premier = !raid.etat || !seance?.raid;
  E.prochaineLocale = Date.now() + E.reste;
  raid.etat = E; raid.fx = fx; raid.boss = E.chef || E.boss;
  if (premier) { // début du combat pour ce joueur
    vus = new Set();
    seance = { titre: BR(E.boss).nom, items: [], i: 0, pts: 0, max: 0, combo: 0, perles: 0, t0: Date.now(), etat: {}, wid: BR(E.boss).matiere, raid: true,
      rc: { mode: "menu", turbo: 0, pp: ATTAQUES.map(a => a.pp), boost: 1, etats: {}, t0: 0 } };
    ecran = "seance"; modal = false;
  }
  seance.titre = BR(E.boss).nom; seance.wid = BR(E.boss).matiere;
  if (fx.manche) sfx("phase", 200);
  const rc = seance.rc, moi = raid.moi.id;
  const et = fx.boss?.etats?.[moi]; if (et) rc.etats[et] = et === "aveugle" ? 2 : 1;
  if (fx.drain?.includes(moi)) rc.turbo = Math.max(0, rc.turbo - 2);
  if (fx.coup || fx.boss) sfx(fx.boss ? (fx.boss.a.fx === "eclair" ? "eclair" : "touche") : "tir");
  if (fx.phase || fx.eau) sfx("phase", 200);
  if (E.fin && !raid.fini) finRaid(E.fin === "victoire");
  if (premier || rc.mode !== "question" || raid.fini) render(premier || !!E.fin);
  else majArene();
}
function finRaid(victoire) {
  raid.fini = true; seance.rc.mode = "fin";
  S.raids = S.raids || {};
  if (victoire) { const p = S.raids[raid.boss] ? 40 : 150; S.raids[raid.boss] = (S.raids[raid.boss] || 0) + 1; S.perles += p; raid.gain = p; }
  const d = today(); if (S.last !== d) { S.streak = S.last === addDays(d, -1) ? S.streak + 1 : 1; S.last = d; }
  save(); sfx(victoire ? "victoire" : "defaite", 600); clearInterval(raid.tic);
}
function raidAttaquer(k) {
  const rc = seance.rc, j = raid.etat.joueurs[raid.moi.id];
  if (rc.mode !== "menu" || !j || j.pv <= 0 || rc.pp[k] <= 0 || (rc.etats.equation && k !== 3)) return;
  const it = questionCombat(seance.wid, k); if (!it) return;
  rc.pp[k]--; it.attaque = k; seance.items.push(it); seance.i = seance.items.length - 1; seance.etat = {};
  if (rc.etats.aveugle) { seance.etat.flou = true; if (!--rc.etats.aveugle) delete rc.etats.aveugle; }
  rc.mode = "question"; rc.t0 = Date.now(); sfx("choix"); render(true);
}
function raidCoup(ok) { // appelé par gain() quand le joueur a répondu
  const s = seance, rc = s.rc, it = s.items[s.i], A = ATTAQUES[it.attaque];
  if (it.attaque === 3) delete rc.etats.equation;
  const envoyer = (t, d) => raid.hote ? hoteRecoit({ t, d, de: raid.moi.id }) : raid.reseau.envoyer(t, d);
  if (ok > 0) {
    const crit = ok === 1 && it.kind === "qcm" && !s.etat.flou && Date.now() - rc.t0 < 8000, gave = rc.etats.gave ? 0.5 : 1; delete rc.etats.gave;
    const d = Math.round(A.deg * ok * rc.boost * gave * (crit ? 1.5 : 1) * (0.9 + Math.random() * 0.2));
    rc.boost = 1; rc.turbo = Math.min(TURBO, rc.turbo + 1); rc.dernier = `${A.nom} touche : ${d} dégâts${crit ? ", coup critique" : ""}.`;
    envoyer("coup", { d, a: A.id, nom: A.nom, crit });
  } else { rc.dernier = `${A.nom} rate. Le boss riposte sur toi.`; envoyer("rate", {}); }
}
function raidSpecial(id) {
  const rc = seance.rc; if (rc.turbo < TURBO) return;
  rc.turbo = 0; rc.mode = "menu";
  if (id === "salinite") rc.boost = 2;
  else raid.hote ? hoteRecoit({ t: "special", d: { id }, de: raid.moi.id }) : raid.reseau.envoyer("special", { id });
  sfx("turbo"); render();
}
function raidSuite() {
  const rc = seance.rc; if (rc.mode === "fin") return; rc.mode = "menu"; seance.etat = {};
  if (rc.pp.every(p => p <= 0)) rc.pp = ATTAQUES.map(a => a.pp);
  render(true);
}

// ---------- écrans ----------
function vRaidSalon() {
  if (!raid) raid = { vue: "accueil", msg: "" };
  const local = !window.COMPTE?.sb;
  if (raid.vue === "accueil") {
    ouvrirHall();
    const boss = Object.entries(BS).sort((a, b) => a[1].rang - b[1].rang).map(([id, B], i) => {
      const ok = bossVisibles() && !B.bientot; // en équipe, tous les boss sont ouverts
      return `<button class="boss-fiche press grow enter" style="--i:${i + 3}" data-a="raid-creer" data-v="${id}" ${ok ? "" : "disabled"}>
        <span class="portrait ${ok ? "" : "ferme"} ${B.nb ? "nb" : ""}"><span class="spr" style="background-image:url(${BOSS.feuille(id, 0)})"></span></span>
        <span class="bf-txt"><b>${bossVisibles() ? esc(B.nom) : "Boss masqué"}</b><span>${ok ? "Ouvrir un salon pour ce boss" : "Bats-le d'abord en solo dans l'arène"}</span>${S.raids?.[id] ? `<span class="bf-meta">Raid gagné ${S.raids[id]} fois</span>` : ""}</span></button>`;
    }).join("");
    return { main: `${hud(`<button class="icon-btn press grow" data-a="nav" data-v="arene" aria-label="Retour à l'arène">${ICON.retour}</button>`)}
      <h1 class="reveal">Raid à plusieurs</h1>
      <p class="enter" style="--i:1">Deux manches : d'abord le mini-boss qui garde le passage, puis le boss lui-même. Entre les deux, l'équipe regagne 25 PV. Toute l'équipe attaque en même temps. Ses PV augmentent avec le nombre de joueurs, et il frappe sur un minuteur : une attaque sur trois touche tout le monde. Une erreur, et il riposte sur toi.</p>
      ${local ? `<p class="muted enter" style="--i:2">Mode local : ouvre ce jeu dans un deuxième onglet pour jouer à deux sur cet ordinateur. Une fois le site en ligne, chacun rejoint depuis son téléphone.</p>` : ""}
      ${raid.msg ? `<div class="enter feedback bad">${esc(raid.msg)}</div>` : ""}
      <h2 class="enter" style="--i:2">Salons ouverts</h2>
      <div class="boss-liste" id="salons-ouverts">${listeSalons()}</div>
      <h2 class="enter" style="--i:2">Rejoindre avec un code</h2>
      <div class="rejoindre enter" style="--i:3"><label class="champ"><span>Code à 4 lettres</span><input id="code-raid" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
        ${!window.COMPTE ? `<label class="champ"><span>Ton pseudo</span><input id="pseudo-raid" maxlength="20" value="${esc(monPseudo())}"></label>` : ""}</div>
      <h2 class="enter" style="--i:3">Ou ouvrir un salon</h2><div class="boss-liste">${boss}</div>`,
      dock: `<button class="btn primary press grow" data-a="raid-rejoindre">Rejoindre avec ce code</button>`, nav: nav("arene") };
  }
  const B = raid.boss && BR(raid.boss);
  const liste = raid.membres.map((m, i) => `<div class="membre-salon enter" style="--i:${i + 3}"><img src="${imgJoueur(m)}" alt=""><b>${esc(m.pseudo)}</b><span>${m.hote ? "Hôte" : m.id === raid.moi.id ? "Toi" : "Prêt"}</span></div>`).join("");
  return { main: `<div class="top"><button class="icon-btn press grow" data-a="raid-quitter" aria-label="Quitter le salon">${ICON.fermer}</button><div class="titre-combat">Salon de raid<span>${B ? esc(B.nom) : "Recherche du salon…"}</span></div></div>
    <section class="salon">
      <p class="muted enter" style="--i:1">Code à donner à ton équipe</p>
      <div class="code-raid reveal">${raid.code}</div>
      ${B && MINI[miniDe(raid.boss)] ? (M => `<div class="salon-boss enter" style="--i:2"><span class="portrait ${M.nb ? "nb" : ""}"><span class="spr" style="background-image:url(${BOSS.feuille(miniDe(raid.boss), 0)})"></span></span><div><b>Manche 1 : ${esc(M.nom)}</b><span>${esc(M.desc)}</span></div></div>`)(MINI[miniDe(raid.boss)]) : ""}
      ${B ? `<div class="salon-boss enter" style="--i:2"><span class="portrait ${B.nb ? "nb" : ""}"><span class="spr" style="background-image:url(${BOSS.feuille(raid.boss, 0)})"></span></span><div><b>${MINI[miniDe(raid.boss)] ? "Manche 2 : " : ""}${esc(B.nom)}</b><span>${esc(B.desc)}</span></div></div>` : ""}
      <h2 class="enter" style="--i:2">Équipe (${raid.membres.length})</h2><div class="membres-salon">${liste}</div>
    </section>`,
    dock: raid.hote ? `<button class="btn primary press grow" data-a="raid-lancer" ${raid.membres.length ? "" : "disabled"}>Lancer le raid à ${raid.membres.length || 1}</button>`
      : `<button class="btn press" disabled>En attente du lancement par l'hôte</button>` };
}
function areneRaid() {
  const E = raid.etat, B = BR(E.boss), fx = raid.fx || {}; raid.fx = null;
  const moi = raid.moi.id, ids = Object.keys(E.joueurs);
  const reste = Math.max(0, E.prochaineLocale - Date.now()), tot = intervalle(E);
  let effets = "";
  if (fx.coup) effets += `<div class="tir t-${fx.coup.a}">${Array.from({ length: fx.coup.a === "bulle" ? 4 : fx.coup.a === "sonar" ? 3 : 1 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div>`
    + `<div class="degat sur-boss">−${fx.coup.d}<small>${esc(E.joueurs[fx.coup.qui]?.pseudo || "")}${fx.coup.crit ? " · critique" : ""}</small></div>`;
  const fb = fx.boss;
  if (fb) {
    const a = fb.a;
    if (a.fx === "eclair") effets += `<svg class="eclair-fx" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="112,30 98,42 104,46 84,56 90,60 66,68 72,72 42,80"/><polyline class="coeur" points="112,30 98,42 104,46 84,56 90,60 66,68 72,72 42,80"/></svg>`;
    const vol = { eclair: ["leurre", "leurre"], perche: ["perchette"], zeolithe: ["zeolithe", "zeolithe", "zeolithe"], gouttes: ["goutte", "goutte", "goutte"], bars: ["bar", "bar", "bar"], dorades: ["dorade", "dorade"],
      bancs: ["bar", "dorade", "bar", "dorade"], granules: ["granules", "granules", "granules"], polypteres: Array(Math.min(5, fb.coups + 1)).fill("polyptere") }[a.fx];
    if (vol) effets += vol.map((n, k) => `<img class="proj-b p-${n}" style="--k:${k}" src="${BOSS.sprite(n)}" alt="">`).join("");
    if (a.fx === "tempete") effets += `<div class="pluie"></div>`;
    if (fb.eq) effets += fb.eq.map((t, k) => `<span class="proj-b eq ${a.fx === "tempete" ? "emo" : ""}" style="--k:${k}">${a.fx === "tempete" ? esc(t) : html(t)}</span>`).join("");
  }
  if (fx.eau) effets += `<div class="vague-eau"></div>`;
  if (fx.phase) effets += `<div class="eclat-phase"></div>`;
  if (fx.soinB) effets += `<div class="degat soin sur-boss">+${fx.soinB}</div>`;
  const equipe = ids.map(id => {
    const j = E.joueurs[id], touche = fb?.d?.[id] != null;
    return `<div class="membre ${id === moi ? "moi" : ""} ${j.pv <= 0 ? "hors" : ""} ${touche ? "touche-j" : ""} ${fx.reanime === id || fx.soinEq ? "soigne" : ""}">
      ${touche ? `<span class="degat sur-membre">−${fb.d[id]}</span>` : ""}<img src="${imgJoueur(j)}" alt=""><span>${esc(id === moi ? "Toi" : j.pseudo)}</span></div>`;
  }).join("");
  const ko = E.fin === "victoire";
  return `<div class="arene raid ${fx.intro ? "intro" : ""} ${B.nb && !ko ? "nb" : ""}" style="background-image:url(${BOSS.fond(B.arene)})">
    <div class="combattant boss ${fx.coup ? "touche" : ""} ${fb ? "frappe" : ""} ${ko ? "vaincu" : ""}"><div class="spr" style="background-image:url(${BOSS.feuille(E.boss, E.phase)})"></div></div>
    <div class="equipe-arene ${E.bouclier ? "protege" : ""}">${equipe}</div>
    <div class="carte-pv c-boss"><b>${esc(B.nom)}</b><small>${E.boss !== E.chef ? "Mini-boss · manche 1 sur 2" : `${E.manche === 2 ? "Manche 2 sur 2 · " : ""}Phase ${E.phase + 1} sur ${B.phases.length}`}${E.humeur ? ` · ${E.humeur.nom}` : ""}</small>
      <div class="pv"><i style="--de:${100 * E.pv / E.pvMax}%;--a:${100 * E.pv / E.pvMax}%;--delai:0ms"></i></div><small><b class="nb">${E.pv}</b> / ${E.pvMax} PV</small>
      ${E.fin ? "" : `<div class="minuteur" aria-label="Prochaine attaque du boss"><i style="--de:${100 * reste / tot}%;animation-duration:${reste}ms"></i></div>`}</div>
    ${effets}</div>`;
}
function majArene() { const el = document.getElementById("raid-arene"); if (el) { el.innerHTML = areneRaid(); el.nextElementSibling?.classList.contains("journal") && (el.nextElementSibling.outerHTML = journalRaid()); } }
function journalRaid() {
  const E = raid.etat, rc = seance.rc;
  const etats = Object.keys(rc.etats).map(k => ETATS[k].nom);
  if (E.joueurs[raid.moi.id]?.hamecon) etats.push("Hameçonné");
  if (E.bouclier) etats.push(`Filtre d'équipe (${E.bouclier})`);
  if (rc.boost > 1) etats.push("Salinité ×2 prête");
  return `<div class="dialogue journal">${E.journal.slice(-3).map((l, i, a) => `<p class="${i === a.length - 1 ? "" : "muted"}">${html(l)}</p>`).join("")}${etats.length ? `<span class="etats">${etats.join(" · ")}</span>` : ""}</div>`;
}
function vRaid() {
  const E = raid.etat, B = BR(E.boss), rc = seance.rc, s = seance, j = E.joueurs[raid.moi.id];
  const equipe = Object.values(E.joueurs).map(x => `<div class="pv-membre ${x.pv <= 0 ? "hors" : ""}"><b>${esc(x.pseudo)}</b><div class="pv"><i style="--de:${x.pv}%;--a:${x.pv}%;--delai:0ms"></i></div><small>${x.pv <= 0 ? "Hors combat" : x.pv + " PV"}</small></div>`).join("");
  const top = `<div class="top"><button class="icon-btn press grow" data-a="raid-quitter" aria-label="Quitter le raid">${ICON.fermer}</button>
    <div class="titre-combat">Raid : ${esc(B.nom)}<span>Salon ${raid.code} · ${Object.keys(E.joueurs).length} joueur${Object.keys(E.joueurs).length > 1 ? "s" : ""}</span></div>
    <div class="turbo raid-turbo ${rc.turbo >= TURBO ? "pret" : ""}"><span>Turbo</span>${Array.from({ length: TURBO }, (_, k) => `<i class="${k < rc.turbo ? "plein" : ""}"></i>`).join("")}</div>
    <button class="icon-btn press grow" data-a="lire" aria-label="Lire à voix haute">${ICON.son}</button></div>`;
  let main = top + `<div id="raid-arene">${areneRaid()}</div>` + journalRaid(), dock = "";
  if (rc.mode === "fin") {
    const v = E.fin === "victoire";
    main += `<section class="fin-combat"><h1 class="reveal">${raid.perdu ? "Raid interrompu" : v ? "Raid réussi" : "L'équipe est hors combat"}</h1>
      ${raid.perdu ? `<p>${esc(raid.msgFin)}</p>` : v ? `<div class="gains enter" style="--i:3"><span>${ART.perle(30)}<b>+${raid.gain}</b> perles</span></div>` : `<p class="muted">Gardez le Turbo pour réanimer et soigner l'équipe, et répondez juste : chaque erreur attire une riposte.</p>`}</section>`;
    dock = `<button class="btn primary press grow" data-a="raid-quitter">Retour à l'arène</button>`;
  } else if (rc.mode === "question") {
    const q = corpsItem();
    main += (rc.dernier && (s.etat.rep != null || s.etat.fini) ? `<div class="dialogue">${esc(rc.dernier)}</div>` : "") + `<div class="enter ${s.etat.flou && s.etat.rep == null ? "flou" : ""}" id="it" style="--i:2">${q.main}</div>`;
    dock = q.dock;
  } else if (!j || j.pv <= 0) {
    main += `<div class="equipe-pv">${equipe}</div>`;
    dock = `<button class="btn press" disabled>Tu es hors combat : un coéquipier peut te réanimer avec son Turbo</button>`;
  } else if (rc.mode === "turbo") {
    main += `<div class="equipe-pv">${equipe}</div>`;
    const ko = Object.values(E.joueurs).some(x => x.pv <= 0);
    dock = RAID_SPECIAUX.filter(p => p.id !== "reanimer" || ko).map(p => `<button class="btn press grow att" data-a="raid-special" data-v="${p.id}"><b>${p.nom}</b><span>${p.txt}</span></button>`).join("") + `<button class="btn press grow" data-a="retour-menu">Garder le turbo pour plus tard</button>`;
  } else {
    main += `<div class="equipe-pv">${equipe}</div>`;
    dock = `<div class="attaques">${ATTAQUES.map((a, k) => `<button class="btn press grow att" data-a="attaque" data-k="${k}" ${rc.pp[k] <= 0 || (rc.etats.equation && k !== 3) ? "disabled" : ""}><b>${a.nom}</b><span>${a.type} · ${a.deg} dégâts · ${rc.pp[k]}/${a.pp}</span></button>`).join("")}</div>`
      + (rc.turbo >= TURBO ? `<button class="btn primary press grow turbo-btn" data-a="turbo">Turbo chargé : choisir un pouvoir</button>` : "");
  }
  return { main: `<div class="ecran-raid">${main}</div>`, dock };
}

// ---------- mode quiz : 10 questions chronométrées, points, poissons et skin photo à gagner ----------
const QUIZ_T = 20000, QUIZ_N = 10, SEUIL_PHOTO = 8000;
let chronoQuiz = null;
// poissons gagnés avec les points de quiz (cumulés), ils nagent dans l'aquarium
const POISSONS = [
  { id: "bar", nom: "Bar", seuil: 300 }, { id: "dorade", nom: "Dorade royale", seuil: 1000 }, { id: "perchette", nom: "Perche", seuil: 2000 },
  { id: "huitre", nom: "Huître de Bouzigues", seuil: 3200 }, { id: "polyptere", nom: "Polyptère", seuil: 4800 }, { id: "photo", nom: "Skin photo du sous-marin", seuil: SEUIL_PHOTO, skin: true },
];
const photoOuverte = () => S.quizPts >= SEUIL_PHOTO;
function lancerQuiz(wid) {
  const ws = wid === "tout" ? ORDRE : [wid]; vus = new Set();
  const items = Array.from({ length: QUIZ_N }, (_, k) => questionCombat(alea(ws), [0, 1, 2, 0, 1, 2, 0, 1, 0, 2][k])).filter(it => it && it.kind === "qcm");
  seance = { titre: "Quiz", items, i: 0, pts: 0, max: 0, combo: 0, perles: 0, t0: Date.now(), etat: {}, wid, quiz: { score: 0, wid, bonnes: 0 } };
  ecran = "seance"; modal = false; render(true);
}
function quizPoints(ok) {
  const s = seance, Q = s.quiz, e = s.etat; clearTimeout(chronoQuiz);
  if (ok <= 0) return;
  const vitesse = Math.max(0, 1 - (Date.now() - (e.t0 || Date.now())) / QUIZ_T);
  const mult = Math.min(3, 1 + Math.floor((s.combo - 1) / 3) * 0.5); // ×1,5 dès 4 bonnes d'affilée, ×2 dès 7…
  const pts = Math.round((100 + 100 * vitesse) * ok * mult);
  Q.score += pts; Q.bonnes += ok === 1 ? 1 : 0; Q.dernier = { pts, mult };
}
function finQuiz() {
  clearTimeout(chronoQuiz);
  const s = seance, Q = s.quiz, avant = S.quizPts;
  S.quizPts += Q.score; Q.record = Q.score > (S.quizBest[Q.wid] || 0); S.quizBest[Q.wid] = Math.max(S.quizBest[Q.wid] || 0, Q.score);
  Q.perles = Math.round(Q.score / 25); S.perles += Q.perles;
  Q.nouveaux = POISSONS.filter(p => p.seuil > avant && p.seuil <= S.quizPts);
  Q.nouveaux.forEach(p => { if (!p.skin && !S.poissons.includes(p.id)) S.poissons.push(p.id); if (p.skin && !S.skins.includes("photo")) S.skins.push("photo"); });
  const d = today(); if (S.last !== d) { S.streak = S.last === addDays(d, -1) ? S.streak + 1 : 1; S.last = d; }
  save(); ecran = "fin"; render(true);
}
const NOMS_Q = { tout: "Toutes les matières", physico: "Physico-chimie", biogestion: "Biogestion", bio: "Biologie" };
function vQuiz() {
  const proch = POISSONS.find(p => p.seuil > S.quizPts), prec = [...POISSONS].reverse().find(p => p.seuil <= S.quizPts)?.seuil || 0;
  const pct = proch ? 100 * (S.quizPts - prec) / (proch.seuil - prec) : 100;
  const choix = ["physico", "biogestion", "bio"].map((w, i) => `<button class="site press grow enter" style="--i:${i + 4}" data-a="quiz" data-v="${w}">${ART.embleme(w, 64)}
    <span class="site-txt"><b>${NOMS_Q[w]}</b><span>Record : ${S.quizBest[w] || 0} points</span></span></button>`).join("");
  const lot = proch ? (proch.skin ? `<span class="lot">${ART.sub("photo", 96)}</span>` : `<img class="lot px" src="${BOSS.sprite(proch.id)}" alt="">`) : "";
  return { main: `${hud()}
    <h1 class="reveal">Quiz chrono</h1>
    <p class="enter" style="--i:1">10 questions, 20 secondes chacune. Plus tu réponds vite, plus tu marques. Enchaîne les bonnes réponses pour multiplier tes points jusqu'à ×3.</p>
    <section class="piste-quiz enter" style="--i:2">${lot}<div class="pq-txt"><b class="num">${S.quizPts} points</b>
      <span>${proch ? `Encore ${proch.seuil - S.quizPts} points pour : ${proch.nom}` : "Tu as tout débloqué, skin photo compris."}</span>
      <span class="jauge"><i style="width:${pct}%"></i></span></div></section>
    <h2 class="enter" style="--i:3">Choisis ta matière</h2><div class="sites">${choix}</div>`,
    dock: `<button class="btn primary press grow" data-a="quiz" data-v="tout">Quiz toutes matières<span class="sub">Record : ${S.quizBest.tout || 0} points</span></button>`, nav: nav("quiz") };
}
function vFinQuiz() {
  const Q = seance.quiz;
  const nouv = Q.nouveaux.map(p => `<div class="nouvelle enter" style="--i:6">${p.skin ? ART.sub("photo", 140) : `<img class="px" src="${BOSS.sprite(p.id)}" alt="" style="width:120px">`}<div><b>${p.skin ? "Skin photo débloqué" : `Nouveau poisson : ${p.nom}`}</b><span>${p.skin ? "Va au chantier pour mettre ta photo sur ton sous-marin." : "Il nage maintenant dans ton aquarium."}</span></div></div>`).join("");
  return { main: `<section class="resultat">
    <div class="sub-fin reveal">${ART.sub(S.skin, 200)}</div>
    <h1 class="reveal" style="--i:1">${Q.record ? "Nouveau record" : "Quiz terminé"}</h1>
    <div class="score-fin reveal" style="--i:2">${Q.score}<small>points</small></div>
    <div class="gains enter" style="--i:4"><span>${ART.perle(30)}<b>+${Q.perles + seance.perles}</b> perles</span></div>
    <p class="enter" style="--i:5">${Q.bonnes} bonne${Q.bonnes > 1 ? "s" : ""} réponse${Q.bonnes > 1 ? "s" : ""} sur ${seance.items.length}. Total : <b class="num">${S.quizPts} points</b>.</p>
    ${nouv}</section>`,
    dock: `<div class="row"><button class="btn press grow" data-a="nav" data-v="quiz">Retour au quiz</button><button class="btn primary press grow" data-a="quiz" data-v="${Q.wid}">Rejouer</button></div>` };
}

function tableTAJ(v, revele) { // carte de chaleur : plus la case est foncée, plus le TAJ est élevé
  const T = CALC.TAJ, max = 3.9;
  return `<div class="taj-wrap"><table class="taj"><tr><th>Pmi</th>${T.temps.map(t => `<th>${t} °C</th>`).join("")}</tr>${T.rows.map((r, ri) => `<tr class="${v && ri === v.ri ? "hl" : ""}"><th>${r[0]}</th>${r[3].map((x, ti) => {
    const a = (0.1 + 0.62 * x / max).toFixed(2), hit = revele && v && ri === v.ri && ti === v.ti;
    return `<td class="${hit ? "hit" : ""}" style="background:rgba(110,123,255,${(a * 0.75).toFixed(2)})">${String(x).replace(".", ",")}</td>`;
  }).join("")}</tr>`).join("")}</table></div>`;
}


function texteCourant() {
  if (seance.raid && seance.rc.mode !== "question") return raid.etat.journal.slice(-1)[0];
  if (seance.combat && seance.combat.mode !== "question") return seance.combat.msg;
  const it = seance.items[seance.i], e = seance.etat;
  if (it.kind === "learn") return it.text + (it.check ? ". Question : " + it.check.q.replace(/\n\n/, ". ") + ". " + it.check.opts.map((o, k) => `Réponse ${k + 1} : ${o}`).join(". ") : "");
  if (it.kind === "qcm") return it.q + ". " + it.opts.map((o, k) => `Réponse ${k + 1} : ${o}`).join(". ");
  if (it.kind === "flash" || it.kind === "open") return it.q + (e.vu ? ". Réponse : " + it.r : "");
  if (it.kind === "exo") return `${it.ex.titre}. ${it.ex.q}` + (e.fini ? ". Correction : " + it.ex.etapes.join(". ") : "");
  if (it.kind === "match") return "Associe chaque mot à sa définition. " + it.pairs.map(p => p[0]).join(", ");
  if (it.kind === "calc") { const st = it.ex.etapes[Math.min(e.step || 0, it.ex.etapes.length - 1)]; return `${it.ex.titre}. ${it.ex.donnees.join(". ")}. ${st.label}${st.choix ? ". " + st.choix.join(". ") : ""}`; }
  return "";
}

// ---------- actions ----------
function verifierCalc(val) {
  const it = seance.items[seance.i], e = seance.etat, st = it.ex.etapes[e.step];
  let ok;
  if (st.choix) ok = val === st.rep;
  else {
    const x = parseFloat(String(val).replace(/\s/g, "").replace(",", "."));
    if (Number.isNaN(x)) { e.msg = "Écris seulement un nombre (la virgule ou le point marchent)."; return render(); }
    ok = Math.abs(x - st.rep) <= Math.max(Math.abs(st.rep) * 0.03, 0.006);
  }
  if (ok) { son(true); e.step++; e.essais = 0; e.msg = ""; e.val = ""; e.hint = false; }
  else {
    e.essais++; son(false); e.val = st.choix ? "" : val;
    if (e.essais >= 2) { e.rate++; e.ratees.push(e.step); e.msg = ""; e.step++; e.essais = 0; e.val = ""; e.hint = false; }
    else { e.msg = "Pas encore. Vérifie les unités, ou regarde l'indice."; e.hint = true; }
  }
  if (e.step >= it.ex.etapes.length) { e.fini = true; grade(it.key, e.rate ? 0 : 1); gain(e.rate ? 0 : 1, 2); }
  render();
}


// ---------- actions ----------
function verifierCalc(val) {
  const it = seance.items[seance.i], e = seance.etat, st = it.ex.etapes[e.step];
  let ok;
  if (st.choix) ok = val === st.rep;
  else {
    const x = parseFloat(String(val).replace(/\s/g, "").replace(",", "."));
    if (Number.isNaN(x)) { e.msg = "Écris seulement un nombre (la virgule ou le point marchent)."; return render(); }
    ok = Math.abs(x - st.rep) <= Math.max(Math.abs(st.rep) * 0.03, 0.006);
  }
  if (ok) { son(true); e.step++; e.essais = 0; e.msg = ""; e.val = ""; e.hint = false; }
  else {
    e.essais++; son(false); e.val = st.choix ? "" : val;
    if (e.essais >= 2) { e.rate++; e.ratees.push(e.step); e.msg = ""; e.step++; e.essais = 0; e.val = ""; e.hint = false; }
    else { e.msg = "Pas encore. Vérifie les unités, ou regarde la formule."; e.hint = true; }
  }
  if (e.step >= it.ex.etapes.length) { e.fini = true; grade(it.key, e.rate ? 0 : 1); gain(e.rate ? 0 : 1, 2); }
  render();
}
function lancerNiveau(wid, k) {
  const et = etapes(wid)[k]; if (!et || !ouvert(wid, k)) return;
  monde = wid;
  demarrer(et.type === "boss" ? "Boss : " + et.titre : et.titre, contenu(wid, et), { wid, etape: et, epreuve: et.type === "boss" ? `${wid}:${et.ek}` : null });
}

const actions = {
  nav(el) { choixSkin = null; aller({ carte: "port", quiz: "quiz", arene: "arene", aquarium: "aquarium", boutique: "boutique", td: "td" }[el.dataset.v] || "port"); },
  site(el) { aller("carte", el.dataset.w); },
  niveau(el) { lancerNiveau(ecran === "fin" && seance?.wid ? seance.wid : monde, +el.dataset.k); },
  mission() { demarrer("Plongée du jour", mission()); },
  skin(el) { choixSkin = el.dataset.v; render(); },
  acheter() { const k = ART.SKINS.find(s => s.id === choixSkin); if (!k || S.perles < k.prix || S.skins.includes(k.id)) return; S.perles -= k.prix; S.skins.push(k.id); S.skin = k.id; save(); son(true); render(); },
  equiper() { if (S.skins.includes(choixSkin)) { S.skin = choixSkin; save(); render(); } },
  reglages() { modal = true; render(); },
  deconnexion() { window.COMPTE?.deconnexion(); },
  "fermer-modal"() { modal = false; render(); },
  quitter() { window.speechSynthesis?.cancel(); clearTimeout(chronoQuiz); if (seance.quiz) { seance = null; return aller("quiz"); } if (seance.raid) return quitterRaid(); if (seance.combat) { seance = null; return aller("arene"); } const w = seance.wid, et = seance.etape; seance = null; et ? aller("carte", w) : aller("port"); },
  lire() { lire(texteCourant()); },
  compris() { const it = seance.items[seance.i]; S.seen[it.key] = 1; save(); suivant(); },
  suivant,
  choix(el) {
    const it = seance.items[seance.i].check || seance.items[seance.i], e = seance.etat; if (e.rep != null) return;
    e.rep = +el.dataset.k;
    if (e.rep < 0) { grade(it.key, 0); seance.max++; seance.combo = 0; return render(); } // « je ne sais pas » : pas de bulle perdue
    const ok = e.rep === it.good ? (e.cache ? 0.5 : 1) : 0; grade(it.key, ok); gain(ok); render();
  },
  voir() { seance.etat.vu = true; render(); },
  note(el) { const it = seance.items[seance.i], n = +el.dataset.n; grade(it.key, n); gain(n); suivant(); },
  paire(el) {
    const it = seance.items[seance.i], e = seance.etat, id = el.dataset.s + el.dataset.k;
    if (!e.sel || e.sel[0] === el.dataset.s) { e.sel = id; return render(); }
    const a = +e.sel.slice(1), b = +el.dataset.k;
    if (a === b) { e.ok.push(a); son(true); } else { e.err++; son(false); el.classList.add("ko"); e.sel = null; setTimeout(render, 380); return; }
    e.sel = null;
    if (e.ok.length === it.pairs.length) { const ok = e.err <= 1 ? 1 : 0; it.keys.forEach(k => grade(k, ok)); gain(ok, 2); }
    render();
  },
  aide() { modal = "aide"; render(); },
  moitie() { const it = seance.items[seance.i], e = seance.etat; if (e.cache || e.rep != null) return;
    e.cache = shuffle(it.opts.map((_, k) => k).filter(k => k !== it.good)).slice(0, it.opts.length - 2); render(); },
  "voir-exo"() { seance.etat.fini = true; render(); },
  "verifier-exo"() {
    const it = seance.items[seance.i], e = seance.etat, val = document.getElementById("calc-in")?.value ?? "";
    const x = parseFloat(val.replace(/\s/g, "").replace(",", "."));
    if (Number.isNaN(x)) { e.msg = "Écris seulement un nombre (la virgule ou le point marchent)."; return render(); }
    const ok = Math.abs(x - it.ex.num.v) <= Math.abs(it.ex.num.v) * 0.03 + 1e-9;
    if (!ok && ++e.essais < 2) { e.val = val; e.msg = "Pas encore. Ouvre l'aide pour revoir les formules, puis réessaie."; son(false); return render(); }
    e.fini = true; e.ok = ok; grade(it.key, ok ? 1 : 0); gain(ok ? 1 : 0, 2); render();
  },
  indice() { seance.etat.hint = true; render(); },
  verifier() { verifierCalc(document.getElementById("calc-in")?.value ?? ""); },
  "calc-choix"(el) { verifierCalc(+el.dataset.k); },
  combat(el) { lancerCombat(el.dataset.v); },
  attaque(el) { seance.raid ? raidAttaquer(+el.dataset.k) : attaquer(+el.dataset.k); },
  turbo() { (seance.rc || seance.combat).mode = "turbo"; render(); },
  "raid"() { ouvrirRaid(); },
  quiz(el) { lancerQuiz(el.dataset.v); },
  "raid-creer"(el) { lirePseudo(); let c = ""; for (let i = 0; i < 4; i++) c += LETTRES[Math.floor(Math.random() * LETTRES.length)]; connecter(c, true, el.dataset.v); },
  "raid-rejoindre"() {
    lirePseudo(); const code = (document.getElementById("code-raid")?.value || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (code.length !== 4) { raid.msg = "Le code fait 4 lettres."; return render(); }
    connecter(code, false, null);
  },
  "raid-lancer"() { lancerRaid(); },
  "raid-quitter"() { quitterRaid(); },
  "raid-join"(el) { lirePseudo(); connecter(el.dataset.v, false, null); },
  "raid-special"(el) { raidSpecial(el.dataset.v); },
  special(el) { special(el.dataset.v); },
  "retour-menu"() { (seance.rc || seance.combat).mode = "menu"; render(); },
  rejouer() { const s = seance; if (s.combat) return lancerCombat(s.combat.id); lancerNiveau(s.wid, etapes(s.wid).findIndex(e => e.id === s.etape.id)); },
};

app.addEventListener("click", ev => {
  const el = ev.target.closest("[data-a]"); if (!el || el.disabled) return;
  const f = actions[el.dataset.a]; if (f) f(el, ev);
});
app.addEventListener("change", ev => { if (ev.target.matches("[data-photo]")) importerPhoto(ev.target.files[0]); });
app.addEventListener("input", ev => {
  const k = ev.target.dataset.set; if (!k) return;
  S.set[k] = ev.target.type === "checkbox" ? ev.target.checked : +ev.target.value; save();
  if (k !== "vitesse") render();
});
document.addEventListener("keydown", ev => {
  if (modal) { if (ev.key === "Escape") { modal = false; render(); } return; }
  if (ecran === "raid") { if (ev.key === "Enter") { ev.preventDefault(); app.querySelector(".dock .btn.primary")?.click(); } return; }
  if (ecran !== "seance") return;
  const C = seance.combat || seance.rc;
  if (C && C.mode !== "question") {
    if (ev.key === "Escape") return actions.quitter();
    const n = parseInt(ev.key, 10), b = app.querySelector(`.dock [data-k="${n - 1}"]`); if (b) b.click();
    if (ev.key === "Enter") { const p = app.querySelector(".dock .btn.primary"); if (p) p.click(); }
    return;
  }
  const it = seance.items[seance.i], e = seance.etat, tape = ev.target.tagName === "INPUT";
  if (ev.key === "Enter") { ev.preventDefault(); const p = app.querySelector(".dock .btn.primary"); if (p) p.click(); return; }
  if (tape) return;
  if (ev.key === "Escape") return actions.quitter();
  if (ev.key.toLowerCase() === "r") return actions.lire();
  if (ev.key === " " && (it.kind === "flash" || it.kind === "open") && !e.vu) { ev.preventDefault(); return actions.voir(); }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 5) {
    const b = app.querySelector(`#it [data-a="choix"][data-k="${n - 1}"], #it [data-a="calc-choix"][data-k="${n - 1}"]`); if (b) b.click();
    if (e.vu) { const nb = [null, "0", "0.5", "1"][n]; const x = nb && app.querySelector(`[data-a="note"][data-n="${nb}"]`); if (x) x.click(); }
  }
});

if (location.hostname === "localhost") { Object.defineProperty(window, "_seance", { get: () => seance }); Object.defineProperty(window, "_raid", { get: () => raid }); } // tests en local
// KaTeX arrive après le premier affichage : on redessine pour les formules
window.addEventListener("load", () => render());
// démo en local : http://localhost:8765/?demo débloque tout (sites, aquarium, skins, boss, poissons du quiz)
if (location.hostname === "localhost" && new URLSearchParams(location.search).has("demo")) {
  ORDRE.forEach(w => etapes(w).forEach(e => { S.etoiles[e.id] = 3; }));
  Object.assign(S, { perles: 5000, quizPts: Math.max(S.quizPts, 9000), streak: 5, last: today(), poissons: POISSONS.filter(p => !p.skin).map(p => p.id), skins: ART.SKINS.map(k => k.id) });
  Object.keys(BS).forEach(id => { S.boss[id] = S.boss[id] || { v: 1, essais: 1 }; }); S.set.libre = true; save();
  history.replaceState(null, "", location.pathname);
}
if (S.photo) { window.PHOTO_SKIN = S.photo; BOSS.setPhoto(S.photo).then(() => render()); }
render(true);
})();
