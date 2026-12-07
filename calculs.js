// Générateurs d'exercices de calcul. Formules et seuils repris des fiches (Physico-chimie, Biogestion, Repro).
// Chaque appel renvoie un exercice neuf : { monde, titre, donnees[], etapes[{label, unite, rep, formule, detail, choix?}] }
(function () {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (min, max, step = 1) => min + step * Math.floor(Math.random() * ((max - min) / step + 1));
  const f = (x, d = 2) => Number(x.toFixed(d)).toLocaleString("fr-FR", { maximumFractionDigits: d });

  const TAJ = { // table de rationnement du loup (Fiche – Biogestion)
    temps: [13, 15, 17, 19, 21, 23, 25],
    rows: [
      ["2 à 10 g", 6, "1,4 mm", [0.9, 1.7, 2, 2.7, 3.2, 3.7, 3.9]],
      ["7 à 30 g", 20, "2,2 mm", [0.7, 1.1, 1.6, 2.2, 2.5, 2.7, 2.8]],
      ["25 à 50 g", 40, "3,2 mm", [0.54, 0.85, 1.4, 1.95, 2.1, 2.3, 2.4]],
      ["50 à 150 g", 100, "4 mm", [0.3, 0.55, 0.9, 1.1, 1.5, 1.65, 1.75]],
      ["150 à 400 g", 250, "5,5 mm", [0.2, 0.35, 0.65, 0.75, 1, 1.2, 1.4]],
      ["> 400 g", 600, "7,5 mm", [0.1, 0.3, 0.45, 0.65, 0.75, 0.9, 1]],
    ],
  };

  const G = {
    physico: [
      function dilution() {
        const Ca = pick([0.5, 1, 2]), Cb = pick([0.01, 0.02, 0.05, 0.1]), Vb = pick([0.5, 1, 2]);
        const Va = Cb * Vb / Ca;
        return { v: { Ca, Cb, Vb, Va }, titre: "Préparer une dilution", donnees: [`Solution mère : ${f(Ca)} mol/L`, `On veut ${f(Vb)} L à ${f(Cb)} mol/L`],
          etapes: [
            { label: "Volume de solution mère à prélever", unite: "L", rep: Va, formule: "V_a = \\dfrac{C_b \\times V_b}{C_a}", detail: `$V_a = ${f(Cb)} \\times ${f(Vb)} / ${f(Ca)} = ${f(Va, 4)}$ L` },
            { label: "Le même volume en millilitres", unite: "mL", rep: Va * 1000, formule: "1\\ \\text{L} = 1\\,000\\ \\text{mL}", detail: `${f(Va * 1000)} mL, à compléter jusqu'à ${f(Vb)} L` },
          ] };
      },
      function moles() {
        const M = 58.5, m = rnd(5, 60, 5), V = pick([0.5, 1, 2]);
        const n = m / M;
        return { v: { m, V, n }, titre: "Moles et concentration", donnees: [`On dissout ${m} g de NaCl (M = 58,5 g/mol)`, `Volume final : ${f(V)} L`],
          etapes: [
            { label: "Quantité de matière n", unite: "mol", rep: n, formule: "n = \\dfrac{m}{M}", detail: `$n = ${m} / 58{,}5 = ${f(n, 3)}$ mol` },
            { label: "Concentration molaire C", unite: "mol/L", rep: n / V, formule: "C = \\dfrac{n}{V}", detail: `$C = ${f(n, 3)} / ${f(V)} = ${f(n / V, 3)}$ mol/L` },
          ] };
      },
      function durete() {
        const c = rnd(80, 300, 10);
        return { v: { c }, titre: "Convertir une dureté", donnees: [`Une eau contient ${c} mg/L de CaCO₃`],
          etapes: [
            { label: "Dureté en degrés français", unite: "°F", rep: c / 10, formule: "1\\ °F = 10\\ \\text{mg/L de CaCO}_3", detail: `${c} / 10 = ${f(c / 10)} °F` },
            { label: "Dureté en degrés allemands", unite: "°dGH", rep: c / 17.8, formule: "1\\ °dGH \\approx 17{,}8\\ \\text{mg/L}", detail: `${c} / 17,8 = ${f(c / 17.8, 1)} °dGH` },
            { label: "Cette eau est-elle dure (121 à 180 mg/L) ou très dure (plus de 180) ?", choix: ["Douce ou moyenne (moins de 121)", "Dure (121 à 180)", "Très dure (plus de 180)"], rep: c < 121 ? 0 : c <= 180 ? 1 : 2, detail: `${c} mg/L` },
          ] };
      },
      function oxygene() {
        const S = pick([0, 0, 35]), T = rnd(10, 28), Cs = (475 - 2.65 * S) / (T + 33.5);
        const mes = Number((Cs * rnd(55, 100) / 100).toFixed(1));
        return { v: { S, T, Cs, mes }, titre: "Oxygène à saturation", donnees: [`Eau ${S ? "de mer (35 ‰)" : "douce (S = 0)"} à ${T} °C`, `La sonde mesure ${f(mes, 1)} mg/L`],
          etapes: [
            { label: "O₂ à saturation Cs", unite: "mg/L", rep: Cs, formule: "C_s = \\dfrac{475 - 2{,}65\\,S}{T + 33{,}5}", detail: `$C_s = (475 - ${f(2.65 * S)}) / ${f(T + 33.5, 1)} = ${f(Cs)}$ mg/L` },
            { label: "Taux de saturation", unite: "%", rep: mes / Cs * 100, formule: "\\text{Taux} = \\dfrac{C_{mesurée}}{C_s} \\times 100", detail: `${f(mes, 1)} / ${f(Cs)} × 100 = ${f(mes / Cs * 100, 0)} %` },
            { label: "La concentration mesurée permet-elle une bonne croissance (au moins 5 mg/L) ?", choix: ["Oui", "Non"], rep: mes >= 5 ? 0 : 1, detail: `${f(mes, 1)} mg/L ${mes >= 5 ? "≥" : "<"} 5 mg/L` },
          ] };
      },
      function ammoniac() {
        const T = pick([15, 20, 25, 28]), pH = pick([7, 7.5, 8, 8.5]), TAN = pick([0.5, 1, 2, 3]);
        const e = 10.068 - 0.033 * T - pH, p = 100 / (1 + 10 ** e), nh3 = TAN * p / 100;
        return { v: { T, pH, TAN, nh3 }, titre: "Part toxique de l'ammoniac", donnees: [`Eau à ${T} °C, pH ${f(pH, 1)}`, `TAN = ${f(TAN)} mg/L`],
          etapes: [
            { label: "Exposant : 10,068 − 0,033 × T − pH", unite: "", rep: e, formule: "10{,}068 - 0{,}033\\,T - \\text{pH}", detail: `${f(e, 3)}` },
            { label: "Part de NH₃", unite: "%", rep: p, formule: "\\text{NH}_3\\,(\\%) = \\dfrac{100}{1 + 10^{\\,\\text{exposant}}}", detail: `$100 / (1 + 10^{${f(e, 3)}}) = ${f(p)}$ %` },
            { label: "Concentration en NH₃", unite: "mg/L", rep: nh3, formule: "\\text{NH}_3 = \\text{TAN} \\times \\dfrac{\\%}{100}", detail: `${f(TAN)} × ${f(p)} / 100 = ${f(nh3, 3)} mg/L` },
            { label: "Au-dessus du seuil conseillé en SAR (0,02 mg/L) ?", choix: ["Oui, danger", "Non, c'est sous le seuil"], rep: nh3 > 0.02 ? 0 : 1, detail: `${f(nh3, 3)} mg/L comparé à 0,02 mg/L` },
          ] };
      },
      function tampon() {
        const pKa = pick([4.8, 6.4, 7.2, 9.2]), r = pick([0.1, 0.5, 1, 2, 10]);
        const pH = pKa + Math.log10(r);
        return { v: { pKa, pH }, titre: "pH d'un tampon", donnees: [`Couple acide/base de pKa = ${f(pKa, 1)}`, r === 1 ? "Acide et base à la même concentration" : `[base] / [acide] = ${f(r)}`],
          etapes: [{ label: "pH de la solution", unite: "", rep: pH, formule: "\\text{pH} = \\text{p}K_a + \\log\\dfrac{[\\text{A}^-]}{[\\text{HA}]}", detail: `${f(pKa, 1)} + log(${f(r)}) = ${f(pH)}` }] };
      },
      function bilanO2() {
        let Q, Ci, Co, A, apport, conso;
        do {
          Q = rnd(20, 80, 10); Ci = pick([7, 7.5, 8, 8.5]); Co = pick([5, 5.5, 6]); A = rnd(10, 40, 5);
          apport = Q * (Ci - Co) / 1000; conso = A / 24;
        } while (conso - apport < 0.05);
        const BO = conso - apport;
        return { v: { apport, conso, BO }, titre: "Bilan d'oxygène d'un bassin", donnees: [`Débit Q = ${Q} m³/h, eau d'entrée à ${f(Ci, 1)} mg/L`, `On veut au moins ${f(Co, 1)} mg/L en sortie`, `Ration : ${A} kg d'aliment par jour, Ra = 1 kg O₂ par kg d'aliment`, "Coefficient de sécurité k = 1,2"],
          etapes: [
            { label: "Apport d'O₂ par l'eau", unite: "kg O₂/h", rep: apport, formule: "\\text{Apport} = \\dfrac{Q\\,(C_{entrée} - C_{sortie})}{1\\,000}", detail: `${Q} × (${f(Ci, 1)} − ${f(Co, 1)}) / 1 000 = ${f(apport, 3)} kg/h (g/m³ × m³/h = g/h)` },
            { label: "Consommation des poissons", unite: "kg O₂/h", rep: conso, formule: "Cons_{O_2} = \\dfrac{R_a \\times A}{24}", detail: `1 × ${A} / 24 = ${f(conso, 3)} kg/h` },
            { label: "Besoin à couvrir (BO)", unite: "kg O₂/h", rep: BO, formule: "BO = Cons_{O_2} - \\text{Apport}", detail: `${f(conso, 3)} − ${f(apport, 3)} = ${f(BO, 3)} kg/h` },
            { label: "Besoin avec le coefficient de sécurité", unite: "kg O₂/h", rep: BO * 1.2, formule: "BO \\times k", detail: `${f(BO, 3)} × 1,2 = ${f(BO * 1.2, 3)} kg/h à apporter en AOR` },
          ] };
      },
    ],
    biogestion: [
      function cheptel() {
        const V = rnd(20, 120, 10), N = rnd(2000, 20000, 1000), pmi = pick([20, 50, 100, 150, 200, 250, 300, 400]);
        const Bm = N * pmi / 1000;
        return { v: { V, N, Bm }, titre: "Décrire un cheptel", donnees: [`Bassin de ${V} m³`, `${N.toLocaleString("fr-FR")} poissons pour ${Bm.toLocaleString("fr-FR")} kg`],
          etapes: [
            { label: "Poids moyen individuel Pmi", unite: "g", rep: pmi, formule: "P_{mi} = \\dfrac{Bm}{N}", detail: `${Bm} / ${N} = ${f(Bm / N, 3)} kg = ${pmi} g` },
            { label: "Charge C", unite: "kg/m³", rep: Bm / V, formule: "C = \\dfrac{Bm}{V}", detail: `${Bm} / ${V} = ${f(Bm / V, 1)} kg/m³` },
            { label: "Densité D", unite: "ind./m³", rep: N / V, formule: "D = \\dfrac{N}{V}", detail: `${N} / ${V} = ${f(N / V, 0)} poissons/m³` },
          ] };
      },
      function ration() {
        const r = pick(TAJ.rows), ti = rnd(0, 6), T = TAJ.temps[ti], taj = r[3][ti], Bm = rnd(200, 4000, 100);
        const opts = [...new Set([taj, ...r[3]])].sort(() => Math.random() - .5).slice(0, 4);
        if (!opts.includes(taj)) opts[0] = taj;
        opts.sort((a, b) => a - b);
        return { v: { ri: TAJ.rows.indexOf(r), ti, T, taj }, titre: "Calculer la ration du loup", donnees: [`Lot de loups de Pmi ≈ ${r[1]} g (ligne ${r[0]})`, `Biomasse : ${Bm.toLocaleString("fr-FR")} kg`, `Eau à ${T} °C`], table: true,
          etapes: [
            { label: "Lis le TAJ dans la table (% de la biomasse par jour)", choix: opts.map(o => f(o) + " %"), rep: opts.indexOf(taj), detail: `Ligne ${r[0]}, colonne ${T} °C : ${f(taj)} %. Granulé ${r[2]}.` },
            { label: "Ration journalière", unite: "kg/j", rep: Bm * taj / 100, formule: "M_{aliment} = Bm \\times \\dfrac{TAJ}{100}", detail: `${Bm} × ${f(taj)} / 100 = ${f(Bm * taj / 100)} kg/j` },
          ] };
      },
      function conversion() {
        const Bi = rnd(500, 3000, 100), gain = rnd(400, 2000, 100), IC = pick([1.1, 1.2, 1.4, 1.5, 1.6, 1.8, 2]), Ma = Math.round(gain * IC);
        return { v: { Ma, gain }, titre: "Indice de conversion", donnees: [`Biomasse au début : ${Bi} kg, à la fin : ${Bi + gain} kg`, `Aliment distribué sur le cycle : ${Ma} kg`],
          etapes: [
            { label: "Gain de biomasse", unite: "kg", rep: gain, formule: "Bm_{finale} - Bm_{initiale}", detail: `${Bi + gain} − ${Bi} = ${gain} kg` },
            { label: "IC apparent", unite: "", rep: Ma / gain, formule: "IC = \\dfrac{M_{aliment}}{\\text{gain}}", detail: `${Ma} / ${gain} = ${f(Ma / gain)}` },
            { label: "Rendement trophique", unite: "%", rep: 100 * gain / Ma, formule: "R = \\dfrac{1}{IC} \\times 100", detail: `100 / ${f(Ma / gain)} = ${f(100 * gain / Ma, 1)} %` },
          ] };
      },
      function rejets() {
        const Ma = rnd(500, 5000, 100), IC = pick([1.2, 1.4, 1.5, 1.6, 1.8, 2]);
        const mes = (33 * IC - 20) * Ma / 100;
        return { v: { Ma, mes }, titre: "Rejets d'un élevage", donnees: [`Aliment distribué : ${Ma} kg`, `IC = ${f(IC, 1)}`],
          etapes: [
            { label: "Matières en suspension (MES)", unite: "kg", rep: mes, formule: "MES = \\dfrac{(33 \\times IC - 20) \\times MA}{100}", detail: `(33 × ${f(IC, 1)} − 20) × ${Ma} / 100 = ${f(mes, 0)} kg` },
            { label: "Azote ammoniacal total (AAT)", unite: "kg", rep: 0.03 * Ma, formule: "AAT = 0{,}03 \\times MA", detail: `0,03 × ${Ma} = ${f(0.03 * Ma, 1)} kg` },
            { label: "Phosphates PO₄³⁻", unite: "kg", rep: 0.014 * Ma, formule: "PO_4^{3-} = 0{,}014 \\times MA", detail: `0,014 × ${Ma} = ${f(0.014 * Ma, 1)} kg` },
          ] };
      },
      function o2Loup() {
        const P = pick([0.05, 0.1, 0.2, 0.3, 0.5]), T = rnd(13, 25), Bm = rnd(500, 5000, 100);
        const o = 7.5232 * P ** -0.23 * T ** 0.8129, gh = o * Bm / 1000;
        return { v: { P, T, o }, titre: "Consommation d'O₂ du loup", donnees: [`Pmi = ${f(P)} kg, eau à ${T} °C`, `Biomasse du lot : ${Bm} kg`, "Poissons à jeun"],
          etapes: [
            { label: "Consommation par kg de poisson", unite: "mg/kg/h", rep: o, formule: "O_2 = 7{,}5232 \\times P_{mi}^{-0{,}23} \\times T^{0{,}8129}", detail: `7,5232 × ${f(P ** -0.23, 3)} × ${f(T ** 0.8129, 2)} = ${f(o, 0)} mg/kg/h` },
            { label: "Consommation du lot par heure", unite: "g O₂/h", rep: gh, formule: "O_2 \\times Bm \\;/\\; 1\\,000", detail: `${f(o, 0)} × ${Bm} / 1 000 = ${f(gh, 0)} g/h` },
            { label: "Consommation du lot par jour", unite: "kg O₂/j", rep: gh * 24 / 1000, formule: "\\times 24 \\;/\\; 1\\,000", detail: `${f(gh, 0)} × 24 / 1 000 = ${f(gh * 24 / 1000, 1)} kg/j` },
          ] };
      },
    ],
    bio: [
      function rgs() {
        const corps = rnd(500, 3000, 100), pc = pick([2, 4, 6, 8, 9, 12, 15]), gon = Math.round(corps * pc / 100);
        return { v: { corps, gon }, titre: "Rapport gonadosomatique", donnees: [`Femelle de ${corps} g`, `Gonades : ${gon} g`],
          etapes: [{ label: "RGS", unite: "%", rep: 100 * gon / corps, formule: "RGS = \\dfrac{P_{gonades}}{P_{corps}} \\times 100", detail: `${gon} / ${corps} × 100 = ${f(100 * gon / corps, 1)} %` }] };
      },
    ],
  };

  window.CALC = {
    TAJ,
    types: m => (G[m] || []).map(g => g.name),
    nouveau(monde, nom) {
      const list = G[monde] || [];
      const g = nom ? list.find(x => x.name === nom) : pick(list);
      return g ? Object.assign(g(), { monde, type: g.name }) : null;
    },
  };
})();
