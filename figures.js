// Graphiques SVG des exercices de calcul, avec survol (réticule + infobulle). Couleurs validées daltonisme sur #0e0e0d.
(function () {
  const C = { a: "#6e7bff", w: "#f5a524", grid: "#25241f", axis: "#3d3b36", surf: "#191917" };
  const f = (x, d = 2) => Number(x.toFixed(d)).toLocaleString("fr-FR", { maximumFractionDigits: d });
  const REG = {};
  let uid = 0;
  const W = 640;

  function cadre(titre, sous, svg, extra = "") {
    return `<figure class="chart"><figcaption>${titre}</figcaption>${sous ? `<div class="sous">${sous}</div>` : ""}${svg}${extra}<div class="tip" hidden></div></figure>`;
  }
  const ticks = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + i * (b - a) / n);

  // Courbes : o = { titre, sous, x0, x1, y0, y1, series:[{nom, c, fn}], pt:{x, y, txt}, h:{y, txt}, xl, yl, xu, yu, nx, d }
  function courbe(o) {
    const H = 290, L = 52, R = 24, T = 36, B = 46, id = "ch" + uid++;
    const X = x => L + (x - o.x0) / (o.x1 - o.x0) * (W - L - R), Y = y => T + (1 - (y - o.y0) / (o.y1 - o.y0)) * (H - T - B);
    const cl = y => Math.max(o.y0, Math.min(o.y1, y));
    let g = "";
    ticks(o.y0, o.y1, 4).forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.grid}"/><text x="${L - 10}" y="${Y(v) + 4}" text-anchor="end">${f(v, o.d ?? 1)}</text>`; });
    ticks(o.x0, o.x1, o.nx || 6).forEach(v => { g += `<text x="${X(v)}" y="${H - B + 22}" text-anchor="middle">${f(v, 1)}</text>`; });
    const paths = o.series.map(s => {
      let d = "";
      for (let i = 0; i <= 160; i++) { const x = o.x0 + i * (o.x1 - o.x0) / 160; d += (i ? "L" : "M") + X(x).toFixed(1) + " " + Y(cl(s.fn(x))).toFixed(1); }
      const area = o.series.length === 1 ? `<path d="${d}L${X(o.x1)} ${Y(o.y0)}L${X(o.x0)} ${Y(o.y0)}Z" fill="${s.c}" opacity=".1"/>` : "";
      return area + `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    }).join("");
    const noms = o.series.length > 1 ? o.series.map(s => { const y = cl(s.fn(o.x0)); return `<text x="${L + 8}" y="${Y(y) - 10}" class="fort">${s.nom}</text>`; }).join("") : "";
    const h = o.h ? `<line x1="${L}" x2="${W - R}" y1="${Y(o.h.y)}" y2="${Y(o.h.y)}" stroke="${C.w}" stroke-width="1.5"/><text x="${L + 8}" y="${Y(o.h.y) - 7}" class="fort">${o.h.txt}</text>` : "";
    const pt = o.pt ? `<line x1="${X(o.pt.x)}" x2="${X(o.pt.x)}" y1="${Y(o.pt.y)}" y2="${H - B}" stroke="${C.axis}"/><circle cx="${X(o.pt.x)}" cy="${Y(cl(o.pt.y))}" r="7" fill="${o.pt.c || C.a}" stroke="${C.surf}" stroke-width="2.5"/>`
      + `<text x="${X(o.pt.x) + (X(o.pt.x) > W - 200 ? -14 : 14)}" y="${Y(cl(o.pt.y)) - 12}" text-anchor="${X(o.pt.x) > W - 200 ? "end" : "start"}" class="fort">${o.pt.txt}</text>` : "";
    REG[id] = { o, X, Y, L, R, T, B, H, cl };
    const svg = `<svg data-id="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.titre}">${g}<line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="${C.axis}"/>${paths}${h}${noms}${pt}`
      + `<g class="cross" visibility="hidden"><line y1="${T}" y2="${H - B}" stroke="#9a978f" stroke-width="1"/>${o.series.map(s => `<circle r="6" fill="${s.c}" stroke="${C.surf}" stroke-width="2.5"/>`).join("")}</g>`
      + `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${o.xl}</text><text x="${L - 10}" y="12" text-anchor="start" class="fort">${o.yl}</text>`
      + `<rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/></svg>`;
    const leg = o.series.length > 1 ? `<div class="legend">${o.series.map(s => `<span><i style="background:${s.c}"></i>${s.nom}</span>`).join("")}</div>` : "";
    return cadre(o.titre, o.sous, svg, leg);
  }

  // Barres horizontales : o = { titre, sous, unite, bars:[{nom, v, c}] }
  function barres(o) {
    const L = 190, R = 110, rh = 46, H = o.bars.length * rh + 10, max = Math.max(...o.bars.map(b => b.v)) || 1;
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.titre}">` + o.bars.map((b, i) => {
      const y = 8 + i * rh, w = Math.max(6, (W - L - R) * b.v / max), t = 22;
      return `<text x="${L - 14}" y="${y + t / 2 + 5}" text-anchor="end" class="fort">${b.nom}</text>`
        + `<path d="M${L} ${y}H${L + w - 4}q4 0 4 4v${t - 8}q0 4 -4 4H${L}Z" fill="${b.c || C.a}"><title>${b.nom} : ${f(b.v)} ${o.unite}</title></path>`
        + `<text x="${L + w + 10}" y="${y + t / 2 + 5}">${f(b.v, b.v < 1 ? 3 : 1)} ${o.unite}</text>`;
    }).join("") + `<line x1="${L}" x2="${L}" y1="0" y2="${H - 6}" stroke="${C.axis}"/></svg>`;
    return cadre(o.titre, o.sous, svg);
  }

  // Échelle à zones (une teinte, du clair au foncé) : o = { titre, sous, min, max, zones:[{a, b, nom}], val, txt }
  function echelle(o) {
    const L = 16, R = 16, H = 120, y = 46, h = 22, X = v => L + (v - o.min) / (o.max - o.min) * (W - L - R);
    const tons = ["#232850", "#353d99", "#5561e0", "#a3abff"];
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.titre}">`;
    o.zones.forEach((z, i) => {
      const x1 = X(z.a) + (i ? 1 : 0), x2 = X(z.b) - (i < o.zones.length - 1 ? 1 : 0);
      s += `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${h}" rx="4" fill="${tons[i % tons.length]}"/><text x="${(x1 + x2) / 2}" y="${y + h + 22}" text-anchor="middle">${z.nom}</text>`;
    });
    o.zones.slice(1).forEach(z => { s += `<text x="${X(z.a)}" y="${y - 8}" text-anchor="middle">${f(z.a, 1)}</text>`; });
    const xv = X(Math.max(o.min, Math.min(o.max, o.val)));
    s += `<path d="M${xv - 9} ${y - 22}h18l-9 14z" fill="${C.w}"/><line x1="${xv}" x2="${xv}" y1="${y - 8}" y2="${y + h + 4}" stroke="${C.w}" stroke-width="2.5"/>`
      + `<text x="${Math.min(W - 60, Math.max(60, xv))}" y="${y - 28}" text-anchor="middle" class="fort">${o.txt}</text></svg>`;
    return cadre(o.titre, o.sous, s);
  }

  // Béchers : o = { titre, sous, items:[{nom, vol, max, txt}] }
  function bechers(o) {
    const H = 230, bw = 150, gap = (W - o.items.length * bw) / (o.items.length + 1);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.titre}">`;
    o.items.forEach((it, i) => {
      const x = gap + i * (bw + gap), top = 30, bot = 170, hh = bot - top, lvl = Math.max(3, hh * it.vol / it.max);
      s += `<path d="M${x + 6} ${bot - lvl}H${x + bw - 6}V${bot - 8}q0 8 -8 8H${x + 14}q-8 0 -8 -8Z" fill="${C.a}" opacity=".85"/>`
        + `<path d="M${x} ${top - 8}l6 6V${bot - 8}q0 8 8 8H${x + bw - 14}q8 0 8 -8V${top - 2}l6 -6" fill="none" stroke="#9a978f" stroke-width="2.5" stroke-linejoin="round"/>`
        + `<text x="${x + bw / 2}" y="${bot + 26}" text-anchor="middle" class="fort">${it.nom}</text><text x="${x + bw / 2}" y="${bot + 46}" text-anchor="middle">${it.txt}</text>`;
    });
    return cadre(o.titre, o.sous, s + "</svg>");
  }

  // Bassin vu de face : un point par poisson dans 1 m³
  function cube(o) {
    const H = 250, side = 200, x0 = (W - side) / 2, y0 = 16, n = Math.min(o.n, 600), pas = o.n > 600 ? Math.ceil(o.n / 600) : 1;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.titre}"><rect x="${x0}" y="${y0}" width="${side}" height="${side}" rx="6" fill="#22211e" stroke="#9a978f" stroke-width="2"/>`;
    let seed = 7; const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < Math.ceil(n / pas); i++) s += `<circle cx="${x0 + 8 + r() * (side - 16)}" cy="${y0 + 8 + r() * (side - 16)}" r="${n > 300 ? 2 : 3}" fill="${C.a}"/>`;
    s += `<text x="${W / 2}" y="${y0 + side + 26}" text-anchor="middle">${pas > 1 ? `1 point = ${pas} poissons` : "1 point = 1 poisson"}</text></svg>`;
    return cadre(o.titre, o.sous, s);
  }

  const pctNH3 = (T, pH) => 100 / (1 + 10 ** (10.068 - 0.033 * T - pH));
  const FIG = {
    dilution: v => bechers({ titre: "La dilution en image", sous: `On prélève peu de solution mère, puis on complète : la concentration est divisée par ${f(v.Ca / v.Cb, 0)}.`,
      items: [{ nom: "Prélèvement", vol: v.Va, max: v.Vb, txt: `${f(v.Va * 1000)} mL à ${f(v.Ca)} mol/L` }, { nom: "Solution finale", vol: v.Vb, max: v.Vb, txt: `${f(v.Vb)} L à ${f(v.Cb)} mol/L` }] }),
    moles: v => bechers({ titre: "Le sel dissous", sous: `${v.m} g de NaCl, soit ${f(v.n, 3)} mol, dans ${f(v.V)} L.`, items: [{ nom: "Solution", vol: v.V, max: 2, txt: `${f(v.n / v.V, 3)} mol/L` }] }),
    durete: v => echelle({ titre: "Où se place cette eau ?", sous: "Dureté en mg/L de CaCO₃", min: 0, max: 350, val: v.c, txt: `${v.c} mg/L`,
      zones: [{ a: 0, b: 121, nom: "douce ou moyenne" }, { a: 121, b: 180, nom: "dure" }, { a: 180, b: 350, nom: "très dure" }] }),
    oxygene: v => courbe({ titre: "L'O₂ à saturation baisse quand l'eau chauffe", sous: "Passe le doigt ou la souris sur le graphique pour lire chaque valeur.",
      x0: 0, x1: 30, y0: 4, y1: 16, nx: 6, xl: "Température (°C)", yl: "mg/L", xu: "°C", yu: "mg/L",
      series: [{ nom: "Eau douce", c: C.a, fn: T => 475 / (T + 33.5) }, { nom: "Eau de mer 35 ‰", c: C.w, fn: T => (475 - 2.65 * 35) / (T + 33.5) }],
      pt: { x: v.T, y: v.Cs, txt: `${f(v.Cs)} mg/L à ${v.T} °C`, c: v.S ? C.w : C.a }, h: { y: 5, txt: "5 mg/L : minimum pour la croissance" } }),
    ammoniac: v => { const y1 = Math.max(0.05, v.TAN * pctNH3(v.T, 9.5) / 100);
      return courbe({ titre: "Le NH₃ toxique grimpe avec le pH", sous: `TAN = ${f(v.TAN)} mg/L à ${v.T} °C. Une unité de pH en plus multiplie le NH₃ par environ 10.`,
        x0: 6, x1: 9.5, y0: 0, y1: y1, nx: 7, xl: "pH", yl: "NH₃ mg/L", xu: "pH", yu: "mg/L", d: 2,
        series: [{ nom: "NH₃", c: C.a, fn: pH => v.TAN * pctNH3(v.T, pH) / 100 }],
        pt: { x: v.pH, y: v.nh3, txt: `${f(v.nh3, 3)} mg/L` }, h: { y: 0.02, txt: "0,02 mg/L : seuil SAR" } }); },
    tampon: v => echelle({ titre: "Le tampon tient le pH autour du pKa", sous: "Il est efficace entre pKa − 1 et pKa + 1.", min: 0, max: 14, val: v.pH, txt: `pH ${f(v.pH)}`,
      zones: [{ a: 0, b: v.pKa - 1, nom: "forme acide" }, { a: v.pKa - 1, b: v.pKa + 1, nom: "zone tampon" }, { a: v.pKa + 1, b: 14, nom: "forme basique" }] }),
    bilanO2: v => barres({ titre: "Ce que l'eau apporte face à ce que les poissons respirent", sous: "L'écart est à combler par l'aération ou l'oxygène pur.", unite: "kg O₂/h",
      bars: [{ nom: "Apport par l'eau", v: v.apport, c: C.a }, { nom: "Consommation", v: v.conso, c: C.w }, { nom: "Besoin × 1,2", v: v.BO * 1.2, c: C.a }] }),
    cheptel: v => cube({ titre: "Un mètre cube de ce bassin", sous: `${f(v.N / v.V, 0)} poissons et ${f(v.Bm / v.V, 1)} kg par m³.`, n: Math.round(v.N / v.V) }),
    ration: v => { const row = CALC.TAJ.rows[v.ri], Ts = CALC.TAJ.temps, lerp = T => { const i = Math.min(5, Math.max(0, Math.floor((T - 13) / 2))); return row[3][i] + (row[3][i + 1] - row[3][i]) * (T - Ts[i]) / 2; };
      return courbe({ titre: "Plus l'eau est chaude, plus le loup mange", sous: `TAJ de la ligne ${row[0]} selon la température.`, x0: 13, x1: 25, y0: 0, y1: Math.ceil(Math.max(...row[3]) * 1.1 * 10) / 10, nx: 6,
        xl: "Température (°C)", yl: "TAJ %", xu: "°C", yu: "%", series: [{ nom: "TAJ", c: C.a, fn: lerp }], pt: { x: v.T, y: v.taj, txt: `${f(v.taj)} % à ${v.T} °C` } }); },
    conversion: v => barres({ titre: "L'aliment donné face au poids gagné", sous: `IC = ${f(v.Ma / v.gain)} : il faut ${f(v.Ma / v.gain)} kg d'aliment pour 1 kg de poisson.`, unite: "kg",
      bars: [{ nom: "Aliment distribué", v: v.Ma, c: C.w }, { nom: "Gain de poids", v: v.gain, c: C.a }] }),
    rejets: v => barres({ titre: "Ce que l'élevage rejette", sous: `Pour ${v.Ma} kg d'aliment.`, unite: "kg",
      bars: [{ nom: "MES", v: v.mes }, { nom: "Azote (AAT)", v: 0.03 * v.Ma }, { nom: "Phosphates", v: 0.014 * v.Ma }] }),
    o2Loup: v => courbe({ titre: "Le loup respire plus quand l'eau chauffe", sous: `Pmi = ${f(v.P)} kg, à jeun.`, x0: 10, x1: 26, y0: 0, y1: Math.ceil(7.5232 * v.P ** -0.23 * 26 ** 0.8129 / 50) * 50, nx: 8,
      xl: "Température (°C)", yl: "mg/kg/h", xu: "°C", yu: "mg/kg/h", d: 0, series: [{ nom: "O₂", c: C.a, fn: T => 7.5232 * v.P ** -0.23 * T ** 0.8129 }], pt: { x: v.T, y: v.o, txt: `${f(v.o, 0)} mg/kg/h` } }),
    rgs: v => barres({ titre: "La part des gonades dans le poids du corps", sous: `RGS = ${f(100 * v.gon / v.corps, 1)} %.`, unite: "g",
      bars: [{ nom: "Corps", v: v.corps }, { nom: "Gonades", v: v.gon, c: C.w }] }),
  };

  // Survol : réticule + infobulle sur les courbes
  function survol(ev) {
    const svg = ev.target.closest && ev.target.closest("svg[data-id]"); if (!svg) return;
    const R = REG[svg.dataset.id]; if (!R) return;
    const fig = svg.closest(".chart"), tip = fig.querySelector(".tip"), cross = svg.querySelector(".cross");
    const box = svg.getBoundingClientRect(), vx = (ev.clientX - box.left) / box.width * W;
    if (vx < R.L || vx > W - R.R) return cacher(fig);
    const o = R.o, x = o.x0 + (vx - R.L) / (W - R.L - R.R) * (o.x1 - o.x0);
    cross.setAttribute("visibility", "visible");
    cross.querySelector("line").setAttribute("x1", vx); cross.querySelector("line").setAttribute("x2", vx);
    const ys = o.series.map(s => s.fn(x));
    cross.querySelectorAll("circle").forEach((c, i) => { c.setAttribute("cx", vx); c.setAttribute("cy", R.Y(R.cl(ys[i]))); });
    tip.hidden = false;
    tip.innerHTML = `<b>${f(x, 1)} ${o.xu}</b><br>` + o.series.map((s, i) => `${o.series.length > 1 ? s.nom + " : " : ""}${f(ys[i], o.d === 0 ? 0 : ys[i] < 0.1 ? 3 : 2)} ${o.yu}`).join("<br>");
    const scale = box.width / W, top = R.Y(R.cl(Math.max(...ys))) * scale + (box.top - fig.getBoundingClientRect().top);
    tip.style.left = Math.min(box.width - 70, Math.max(70, vx * scale)) + "px"; tip.style.top = (top - 8) + "px";
  }
  function cacher(fig) { const t = fig.querySelector(".tip"); if (t) t.hidden = true; const c = fig.querySelector(".cross"); if (c) c.setAttribute("visibility", "hidden"); }
  document.addEventListener("pointermove", survol);
  document.addEventListener("pointerout", ev => { const fig = ev.target.closest && ev.target.closest(".chart"); if (fig && !fig.contains(ev.relatedTarget)) cacher(fig); });

  window.FIG = ex => (FIG[ex.type] ? FIG[ex.type](ex.v) : "");
})();
