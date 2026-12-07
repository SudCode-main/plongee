// Boss de Plongée : pixel art généré en code (grille + contour auto), décors d'arène et fiches des boss.
// Les sprites ont leur propre palette (choix d'Aurèle) ; l'interface autour reste en Graphite & safran.
(function () {
  const PAL = {
    K: "#141218", // contour
    R: "#2a2232", r: "#3d3148", k: "#18131d", P: "#6b3fa0", // robe sombre, éclairage, ombre, liseré violet
    S: "#e8b48f", s: "#c98d6a", W: "#efece6", w: "#b4afa6", M: "#5b2222", T: "#fbf8f2", // peau, poils blancs, bouche
    E: "#ffd23f", X: "#ff3b3b", // yeux : sith jaune, puis rouge
    G: "#a8983a", g: "#7a7428", D: "#38461f", Y: "#e0cf74", y: "#d9b23a", O: "#e5482a", o: "#ff8a3d", // perche
    L: "#c9d1ff", l: "#ffffff", // éclair
    1: "#f2f2f2", 2: "#d2d2d2", 3: "#a9a9a9", 4: "#7d7d7d", 5: "#505050", 6: "#2c2c2c", 7: "#171717", // noir et blanc (Balmer)
    J: "#1f2430", j: "#323a4d", z: "#c9c6bd", Q: "#c0392b", B: "#5e4130", n: "#8a6446", // Félix : veste, barbe
    U: "#7a4f2a", H: "#4e3018", p: "#8b5a2b", v: "#6f7a52", V: "#454f30", // Jean : cheveux, granulés, polyptère
    a: "#c4ccd4", A: "#6f7f8c", // argent des bars et dorades
    C: "#b67e57", F: "#8f5d3d", f: "#cd9870", N: "#1c1411", Z: "#3b2b22", I: "#24242c", i: "#3b3b48", e: "#141419", // Balmer : peau, cheveux, chemise
    m: "#8a4a3b", q: "#efe6da", x: "#2a1a12", t: "#8fd3ff", u: "#3f8fc4", // lèvres, yeux, gouttes d'eau
    // sous-marin pixel (couleurs reprises des skins)
  };

  // ---------- moteur : une grille de lettres, puis un canvas ----------
  function grille(w, h) {
    const g = Array.from({ length: h }, () => Array(w).fill(null));
    const A = {
      g, w, h,
      px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; },
      get(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? g[y][x] : null; },
      rect(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) A.px(x + i, y + j, c); },
      ell(cx, cy, rx, ry, c, si) {
        for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
          if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!si || si(x, y, g[y]?.[x]))) A.px(x, y, c);
      },
      poly(pts, c) { // remplissage par test du centre de chaque pixel
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
          let dedans = false; const px = x + 0.5, py = y + 0.5;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) dedans = !dedans;
          }
          if (dedans) A.px(x, y, c);
        }
      },
      ligne(x0, y0, x1, y1, c, ep = 1) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
        for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; ep > 1 ? A.rect(Math.round(x - ep / 2), Math.round(y - ep / 2), ep, ep, c) : A.px(x, y, c); }
      },
      recolor(de, vers, si) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === de && (!si || si(x, y))) g[y][x] = vers; },
      contour(c = "K", sauf = "Ll") { // contour extérieur d'un pixel, sauf autour des lueurs
        const add = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (g[y][x]) continue;
          if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = A.get(x + dx, y + dy); return v && v !== c && !sauf.includes(v); })) add.push([x, y]);
        }
        add.forEach(([x, y]) => (g[y][x] = c));
      },
      // ombrage d'une couleur selon sa position dans la ligne (lumière venant de la gauche)
      ombrer(c, clair, sombre, a = 0.3, b = 0.82) {
        for (let y = 0; y < h; y++) {
          const xs = []; for (let x = 0; x < w; x++) if (g[y][x] === c) xs.push(x);
          if (xs.length < 3) continue;
          const x0 = xs[0], x1 = xs[xs.length - 1];
          xs.forEach(x => { const t = (x - x0) / (x1 - x0 || 1); if (t < a) g[y][x] = clair; else if (t > b) g[y][x] = sombre; });
        }
      },
    };
    return A;
  }
  function planche(frames, pal = PAL, echelle = 1) { // frames côte à côte → data URL
    const w = frames[0].w, h = frames[0].h, cv = document.createElement("canvas");
    cv.width = w * frames.length * echelle; cv.height = h * echelle;
    const ctx = cv.getContext("2d");
    frames.forEach((f, k) => f.g.forEach((row, y) => row.forEach((c, x) => {
      if (!c) return; ctx.fillStyle = pal[c] || c; ctx.fillRect((k * w + x) * echelle, y * echelle, echelle, echelle);
    })));
    return cv.toDataURL();
  }

  // ---------- Dark Spocidius : capuche sith, barbe blanche, perche à la main ----------
  function spocidius(f = 0, phase = 0, atk = false) {
    const A = grille(48, 56), cx = 24;
    // robe (trapèze) et capuche
    const hem = f === 1 ? 1 : 0;
    A.poly([[13, 22], [35, 22], [43, 55 - hem], [5, 55]], "R");
    for (let x = 6; x < 43; x += 4) A.px(x, 54 - ((x / 4 + f) % 2), null); // ourlet en dents
    A.ell(cx, 15, 11, 12, "R");
    A.ombrer("R", "r", "k");
    A.ligne(cx, 28, cx, 55, "k");
    A.ell(cx, 17, 7.5, 9, "k");
    // visage
    A.ell(cx, 18, 5.6, 6.6, "S");
    A.recolor("S", "s", (x, y) => x >= 28 || y >= 23);
    [[20, 11], [22, 11], [23, 11], [25, 11], [26, 11], [28, 11], [21, 12], [24, 12], [27, 12]].forEach(([x, y], i) => A.px(x, y, i % 3 ? "w" : "W")); // cheveux courts gris
    A.rect(20, 14, 3, 1, "w"); A.rect(26, 14, 3, 1, "w");          // sourcils
    const oeil = phase >= 1 ? "X" : "E";
    A.rect(21, 15, 2, 1, f === 2 && !atk ? "s" : oeil); A.rect(26, 15, 2, 1, f === 2 && !atk ? "s" : oeil);
    A.px(24, 17, "s"); A.px(24, 18, "s"); A.px(25, 18, "s");          // nez
    // barbe de trois jours blanche + moustache + grand sourire
    for (let y = 20; y <= 25; y++) for (let x = 18; x <= 30; x++) if ("Ss".includes(A.get(x, y)) && (y >= 23 ? (x + y) % 2 : (x + y) % 3 === 0)) A.px(x, y, y >= 24 ? "W" : "w");
    A.rect(22, 19, 5, 1, "w");
    A.rect(22, 21, 5, 1, "T"); A.px(21, 20, "M"); A.px(27, 20, "M"); A.rect(22, 22, 5, 1, "M");
    // bras et mains
    if (atk) { A.ligne(15, 25, 7, 13, "r", 4); A.ell(6, 11, 2.6, 2.6, "S"); }
    else { A.ligne(15, 25, 12, 37, "r", 4); A.ell(12, 39, 2.6, 2.6, "S"); }
    A.ligne(33, 25, 36, 37, "R", 4); A.ell(37, 40, 2.6, 2.6, "S");
    // la perche (tête à droite) : dos olive, ventre clair, barres sombres, nageoires rouges
    const qy = f === 1 ? 1 : 0;
    A.poly([[11, 40], [3, 33 + qy], [5, 40], [3, 47 - qy]], "O"); A.poly([[10, 40], [5, 36 + qy], [6, 40], [5, 44 - qy]], "o");
    A.poly([[15, 36], [18, 30], [20, 35], [22, 30], [24, 35], [26, 31], [27, 36]], "D");
    A.poly([[29, 36], [32, 32], [35, 36]], "g");
    A.ell(26, 40, 15, 5.6, "G"); A.ell(39, 39.5, 6, 5, "G");
    A.recolor("G", "Y", (x, y) => y >= 42); A.recolor("G", "g", (x, y) => y <= 36);
    [[16, 2], [21, 2], [26, 2], [31, 1]].forEach(([x, ww]) => { for (let y = 35; y <= 41 - (x > 28 ? 2 : 0); y++) for (let i = 0; i < ww; i++) if ("GgY".includes(A.get(x + i, y))) A.px(x + i, y, "D"); });
    A.ligne(37, 36, 37, 42, "g");
    A.rect(40, 37, 2, 2, "y"); A.px(41, 38, "K"); A.px(45, 40, "K"); A.px(44, 41, "K");
    A.poly([[21, 44], [23, 49], [26, 45]], "O"); A.poly([[30, 44], [33, 49], [35, 44]], "O"); A.poly([[33, 40], [30, 44], [35, 42]], "o");
    // main droite par-dessus le poisson
    A.ell(37, 41, 2.4, 2.2, "S");
    A.contour();
    // pouvoirs : crépitement à la main, aura qui grandit avec les phases
    if (atk) [[6, 6], [4, 7], [8, 5], [3, 4], [9, 8], [2, 9], [5, 3], [10, 10]].forEach(([x, y], i) => A.px(x, y, i % 2 ? "L" : "l"));
    if (phase >= 1) {
      const pts = phase >= 2 ? 34 : 16;
      for (let i = 0; i < pts; i++) {
        const a = i * 2.399 + f * 0.7, rr = 22 + ((i * 7) % 5);
        const x = Math.round(cx + Math.cos(a) * rr * 0.95), y = Math.round(30 + Math.sin(a) * rr * 1.15);
        if (!A.get(x, y)) A.px(x, y, i % 3 ? "L" : "l");
      }
      if (phase >= 2) A.recolor("K", "P", (x, y) => y < 28 && (x + y + f) % 3 === 0);
    }
    return A;
  }

  // ---------- petits sprites : leurre, perche volante, bulles ----------
  function leurre() {
    const A = grille(14, 8);
    A.ell(6, 3.5, 5, 2.6, "o"); A.recolor("o", "O", (x, y) => y >= 4); A.rect(3, 3, 6, 1, "W"); A.px(9, 2, "K");
    A.ligne(1, 3, 0, 6, "w"); A.ligne(12, 4, 13, 6, "w"); A.px(12, 7, "w");
    A.contour(); return A;
  }
  function perchette() {
    const A = grille(18, 10);
    A.ell(8, 5, 6.5, 3, "G"); A.ell(13, 5, 3, 2.6, "G"); A.recolor("G", "Y", (x, y) => y >= 6);
    [5, 8, 11].forEach(x => A.rect(x, 3, 1, 3, "D")); A.poly([[3, 5], [0, 2], [1, 5], [0, 8]], "O"); A.px(14, 4, "K");
    A.contour(); return A;
  }
  // ---------- Balmer-Z : visage rond, cheveux courts frisés, sourcils épais, chemise noire à col ouvert, zéolithe à la main ----------
  function zeoRoche(A, cx, cy) { A.ell(cx, cy, 3.6, 3, "1"); A.recolor("1", "2", (x, y) => y >= cy + 1 && Math.abs(x - cx) < 5 && Math.abs(y - cy) < 4); [[-1, -1], [1, 0], [-2, 1], [2, -1], [0, 1]].forEach(([dx, dy]) => A.px(cx + dx, cy + dy, "4")); }
  function balmer(f = 0, phase = 0, atk = false) {
    const A = grille(48, 56);
    A.poly([[7, 32], [41, 32], [45, 55], [3, 55]], "I"); A.ombrer("I", "i", "e");
    A.rect(20, 25, 9, 8, "C"); A.poly([[19, 31], [29, 31], [24, 39]], "F");
    A.poly([[16, 31], [21, 31], [24, 39], [19, 37]], "e"); A.poly([[32, 31], [27, 31], [24, 39], [29, 37]], "e");
    A.ell(24, 17, 9, 10, "C"); A.ell(24, 21, 9, 6, "C"); A.ombrer("C", "f", "F", 0.2, 0.8);
    A.ell(14.4, 18, 1.6, 2.6, "F"); A.ell(33.6, 18, 1.6, 2.6, "F");
    A.ell(24, 9.5, 9.6, 5, "N", (x, y) => y <= 10); A.rect(15, 8, 2, 5, "N"); A.rect(32, 8, 2, 5, "N");
    for (let x = 15; x <= 33; x += 2) A.px(x, 4 + ((x / 2 + f) % 2), "N");
    for (let y = 4; y <= 11; y++) for (let x = 14; x <= 34; x++) if (A.get(x, y) === "N" && (x * 3 + y * 2) % 5 === 0) A.px(x, y, "Z");
    A.rect(18, 13, 5, 1, "N"); A.rect(26, 13, 5, 1, "N"); if (phase >= 1) { A.px(22, 14, "N"); A.px(26, 14, "N"); }
    A.rect(19, 15, 3, 1, "F"); A.rect(26, 15, 3, 1, "F");
    A.rect(19, 16, 3, 1, "q"); A.rect(26, 16, 3, 1, "q"); A.px(20, 16, phase >= 2 ? "X" : "x"); A.px(27, 16, phase >= 2 ? "X" : "x");
    A.px(24, 17, "F"); A.px(24, 18, "F"); A.rect(22, 19, 5, 1, "F"); A.px(23, 20, "F"); A.px(25, 20, "F");
    A.rect(21, 22, 7, 1, "m"); A.rect(22, 23, 5, 1, "m"); A.px(19, 21, "F"); A.px(29, 21, "F");
    A.ligne(11, 33, 9, 46, "I", 4); A.ell(9, 48, 2.5, 2.5, "C");
    if (atk) { A.ligne(37, 33, 42, 21, "I", 4); A.ell(42, 19, 2.6, 2.6, "C"); zeoRoche(A, 44, 15); }
    else { A.ligne(37, 33, 33, 40, "I", 4); A.ell(32, 42, 2.6, 2.6, "C"); zeoRoche(A, 30, 39 - f); }
    A.contour();
    if (phase >= 1) for (let i = 0; i < (phase >= 2 ? 30 : 14); i++) { // gouttes d'eau qui tournent autour de lui
      const t = i * 2.399 + f, rr = 22 + (i % 4), x = Math.round(24 + Math.cos(t) * rr), y = Math.round(30 + Math.sin(t) * rr * 1.1);
      if (!A.get(x, y)) { A.px(x, y, "t"); if (!A.get(x, y + 1)) A.px(x, y + 1, "u"); }
    }
    return A;
  }

  // ---------- Félix la Tempête : crâne rasé, barbe, grand sourire, veste sombre, nuage d'orage ----------
  function felix(f = 0, phase = 0, atk = false) {
    const A = grille(48, 56);
    A.poly([[9, 32], [39, 32], [44, 55], [4, 55]], "J"); A.ombrer("J", "j", "k");
    A.poly([[15, 30], [24, 37], [33, 30], [34, 34], [24, 40], [14, 34]], "j");
    A.ligne(24, 38, 24, 55, "z"); A.rect(9, 35, 4, 1, "Q"); A.rect(35, 35, 4, 1, "Q");
    A.rect(20, 26, 9, 5, "s");
    A.ell(24, 18, 8.5, 9.5, "S", (x, y, v) => !v); A.recolor("S", "s", (x, y) => x >= 30);
    A.px(20, 11, "T"); A.px(21, 11, "T"); A.px(20, 12, "T");
    A.ell(15.3, 18, 1.6, 2.6, "s"); A.ell(32.7, 18, 1.6, 2.6, "s");
    A.rect(19, 13, 4, 1, "B"); A.rect(26, 13, 4, 1, "B");
    [[20, 16], [21, 15], [22, 16], [26, 16], [27, 15], [28, 16]].forEach(([x, y]) => A.px(x, y, "M")); // yeux rieurs
    A.px(24, 17, "s"); A.px(24, 18, "s"); A.px(25, 18, "s");
    for (let y = 19; y <= 27; y++) for (let x = 15; x <= 33; x++) if ("Ss".includes(A.get(x, y))) A.px(x, y, (x * 2 + y) % 5 === 0 ? "n" : "B");
    A.rect(21, 21, 7, 2, "M"); A.rect(22, 21, 5, 1, "T");
    if (atk) { A.ligne(12, 34, 6, 20, "j", 4); A.ell(6, 18, 2.6, 2.6, "S"); A.ligne(36, 34, 42, 20, "J", 4); A.ell(42, 18, 2.6, 2.6, "S"); }
    else { A.ligne(12, 34, 9, 46, "j", 4); A.ell(9, 48, 2.6, 2.6, "S"); A.ligne(36, 34, 39, 46, "J", 4); A.ell(39, 48, 2.6, 2.6, "S"); }
    if (phase >= 1) { // nuage d'orage au-dessus de la tête
      const fonce = phase >= 2;
      const c1 = fonce ? "4" : "w", c2 = fonce ? "5" : "3";
      A.ell(15 + f, 5, 7, 3.6, c1); A.ell(25 + f, 3.6, 9, 3.8, c1); A.ell(34 + f, 5.4, 6, 3, c1); A.rect(10 + f, 6, 30, 3, c1);
      A.recolor(c1, c2, (x, y) => y >= 7 && y < 10);
    }
    A.contour();
    if (phase >= 1) [[20, 7], [21, 8], [27, 7], [26, 8], [29, 7]].forEach(([x, y], i) => { if (!A.get(x + f, y) && (i + f) % 2 === 0) A.px(x + f, y, "L"); });
    if (phase >= 2) for (let i = 0; i < 18; i++) { const x = (i * 11 + f * 3) % 48, y = 8 + (i * 7) % 20; if (!A.get(x, y)) A.px(x, y, "L"); }
    return A;
  }

  // ---------- Jean le Nourricier : cheveux châtains, chemise blanche, seau de granulés, polyptères ----------
  function polyptere(A, x0, y0, long = 26, f = 0) {
    for (let i = 0; i < long; i++) { const y = y0 + Math.round(Math.sin((i + f * 3) / 4)); A.rect(x0 + i, y - 1, 1, 3, i > long - 5 ? "v" : "v"); if (i % 3 === 0 && i < long - 4) A.px(x0 + i, y - 2, "V"); A.px(x0 + i, y + 1, "Y"); }
    A.px(x0 + long - 2, y0 - 1 + Math.round(Math.sin((long - 2 + f * 3) / 4)), "K");
    A.poly([[x0, y0 - 2], [x0 - 4, y0], [x0, y0 + 2]], "V");
  }
  function jean(f = 0, phase = 0, atk = false) {
    const A = grille(48, 56);
    A.poly([[9, 31], [39, 31], [43, 55], [5, 55]], "W"); A.ombrer("W", "T", "w", 0.25, 0.75);
    A.poly([[16, 29], [22, 35], [18, 36]], "T"); A.poly([[32, 29], [26, 35], [30, 36]], "T");
    A.rect(21, 25, 7, 6, "s"); A.poly([[21, 31], [27, 31], [24, 36]], "S");
    A.ell(24, 17, 7.6, 9.2, "S"); A.recolor("S", "s", (x, y) => x >= 29 && y < 31);
    A.ell(16.2, 18, 1.4, 2.4, "s"); A.ell(31.8, 18, 1.4, 2.4, "s");
    A.ell(24, 10, 8.4, 5.4, "U", (x, y) => y <= 12); A.poly([[16, 10], [28, 8], [31, 12], [20, 13], [17, 15]], "U");
    A.rect(16, 11, 2, 5, "U"); A.rect(31, 11, 2, 4, "U");
    for (let x = 17; x <= 31; x += 3) A.ligne(x, 6, x + 2, 11, "H");
    A.rect(19, 14, 4, 1, "H"); A.rect(26, 14, 4, 1, "H");
    A.px(20, 16, "T"); A.px(21, 16, "K"); A.px(27, 16, "K"); A.px(28, 16, "T");
    A.px(24, 18, "s"); A.px(24, 19, "s"); A.rect(22, 22, 5, 1, "M"); A.px(21, 21, "M"); A.px(27, 21, "M");
    A.ligne(12, 33, 10, 46, "w", 4); A.ell(10, 48, 2.5, 2.5, "S");
    if (atk) { A.ligne(36, 33, 41, 20, "w", 4); A.ell(41, 18, 2.6, 2.6, "S"); }
    else { A.ligne(36, 33, 37, 41, "w", 4); A.ell(37, 42, 2.4, 2.4, "S"); }
    // seau de granulés
    const sx = atk ? 32 : 33; A.poly([[sx, 41], [sx + 10, 41], [sx + 9, 51], [sx + 1, 51]], "3"); A.rect(sx, 41, 11, 1, "2"); A.recolor("3", "4", (x, y) => x > sx + 6 && y > 41);
    for (let x = sx + 1; x < sx + 10; x++) if ((x + f) % 2) A.px(x, 40, "p");
    if (phase >= 1) polyptere(A, 3, 53, 24, f);
    if (phase >= 2) polyptere(A, 20, 50, 22, f + 1);
    A.contour();
    if (atk) [[38, 10], [35, 7], [41, 6], [44, 11], [33, 12], [39, 3]].forEach(([x, y]) => { A.px(x, y, "p"); });
    return A;
  }


  // ---------- mini-boss des raids : un lieutenant par boss, affronté avant lui ----------
  function percheSith(f = 0, phase = 0, atk = false) { // perche géante sous capuche sith, tournée vers la gauche
    const A = grille(48, 56), cy = 32 + (f ? 1 : 0);
    A.poly([[37, cy], [47, cy - 8 + f], [44, cy], [47, cy + 8 - f]], "O");
    for (let x = 14; x < 34; x += 3) A.poly([[x, cy - 8], [x + 1.5, cy - 16 - (x % 2) * 2], [x + 3, cy - 8]], "D");
    A.ell(22, cy, 17, 10, "G"); A.ell(9, cy + 1, 7, 7.5, "G");
    A.ombrer("G", "G", "g", 0, 0.86); A.recolor("G", "Y", (x, y) => y >= cy + 5); A.recolor("g", "y", (x, y) => y >= cy + 5);
    [14, 20, 26, 32].forEach(x => A.recolor("G", "D", (xx, y) => (xx === x || xx === x + 1) && y < cy + 4));
    A.poly([[13, cy + 8], [10, cy + 15], [18, cy + 9]], "O"); A.poly([[26, cy + 9], [25, cy + 15], [31, cy + 9]], "O");
    A.ell(10, cy - 5, 9, 6.5, "R", (x, y) => y <= cy - 2); A.recolor("R", "r", (x, y) => x < 6 && y > cy - 8);
    A.rect(5, cy - 1, 3, 2, atk || phase ? "X" : "E"); A.rect(1, cy + 4, atk ? 5 : 4, atk ? 2 : 1, "M");
    A.contour();
    if (atk) [[4, cy - 10], [1, cy - 6], [7, cy - 13]].forEach(([x, y]) => A.ligne(x, y, x - 2, y + 3, "L"));
    return A;
  }
  function golem(f = 0, phase = 0, atk = false) { // golem de zéolithe poreuse
    const A = grille(48, 56), dy = f ? 1 : 0;
    A.rect(15, 46, 7, 9, "4"); A.rect(27, 46, 7, 9, "4");
    A.ell(24, 37 + dy, 13, 11, "3"); A.ell(24, 20 + dy, 8, 7, "3");
    A.ell(40, 35 + dy, 5, 7, "3"); if (atk) A.ell(9, 21, 4.5, 8, "3"); else A.ell(8, 35 + dy, 5, 7, "3");
    A.ombrer("3", "2", "4");
    for (let i = 0; i < 46; i++) { const x = 4 + (i * 13) % 40, y = 12 + (i * 17) % 40; if ("234".includes(A.get(x, y) || "x")) A.px(x, y, i % 3 ? "5" : "1"); }
    A.rect(19, 18 + dy, 3, 2, "1"); A.rect(26, 18 + dy, 3, 2, "1"); A.rect(21, 23 + dy, 6, 1, "6");
    A.contour("7");
    if (atk) zeoRoche(A, 9, 9);
    return A;
  }
  function doradeTempete(f = 0, phase = 0, atk = false) { // dorade royale sous son nuage d'orage
    const A = grille(48, 56), cy = 38 + (f ? 1 : 0);
    A.poly([[35, cy], [46, cy - 9 + f], [43, cy], [46, cy + 9 - f]], "A");
    A.poly([[12, cy - 9], [22, cy - 16], [34, cy - 7]], "A");
    A.ell(21, cy, 15, 11, "a"); A.ombrer("a", "a", "A", 0, 0.88); A.recolor("a", "A", (x, y) => y <= cy - 8);
    A.ligne(12, cy, 33, cy - 1, "w"); A.rect(11, cy - 8, 2, 8, "y");
    A.ell(7, cy - 3, 2.6, 2.6, "T"); A.rect(6, cy - 4, 3, 3, "K"); A.px(6, cy - 4, "T"); A.ligne(3, cy + 4, 8, cy + 4, "M"); if (atk) A.rect(3, cy + 4, 4, 2, "M");
    A.ell(24, 9, 14, 4.5, "5"); A.ell(14, 8, 7, 4, "5"); A.ell(33, 7, 8, 5, "4"); A.ell(24, 6, 7, 4, "4");
    A.contour();
    for (let i = 0; i < 7; i++) { const x = 12 + i * 4, y = 14 + ((i + f) % 3) * 3; A.ligne(x, y, x - 1, y + 2, "L"); }
    if (atk) A.ligne(24, 13, 20, 19, "l", 2), A.ligne(20, 19, 23, 21, "l"), A.ligne(23, 21, 18, 27, "l", 2);
    return A;
  }
  function polyGeant(f = 0, phase = 0, atk = false) { // polyptère géant qui ondule au fond du bassin
    const A = grille(48, 56), yy = i => 36 + Math.round(3 * Math.sin((i + f * 4) / 6));
    A.poly([[42, yy(38)], [47, yy(38) - 6], [47, yy(38) + 6]], "V");
    for (let i = 0; i < 40; i++) {
      const x = 3 + i, y = yy(i), ep = i < 6 ? 3 + i : i > 33 ? Math.max(3, 7 - (i - 33)) : 8, h = Math.floor(ep / 2);
      A.rect(x, y - h, 1, ep, "v"); A.px(x, y + h, "Y");
      if (i % 4 === 0 && i > 7 && i < 36) A.rect(x, y - h - 2, 2, 2, "V");
    }
    A.ell(14, yy(11) + 6, 3, 2, "V"); A.ell(30, yy(27) + 5, 3, 2, "V");
    A.rect(6, yy(3) - 2, 2, 2, "K"); A.px(2, yy(0) - 2, "V"); A.ligne(2, yy(0) + 1, 6, yy(0) + 1, "M"); if (atk) A.rect(2, yy(0) + 1, 4, 2, "M");
    A.contour();
    if (atk) [[2, 26], [8, 22], [14, 25], [5, 18]].forEach(([x, y]) => A.rect(x, y, 2, 2, "p"));
    return A;
  }

  // ---------- projectiles ----------
  function zeolithe() { const A = grille(10, 9); zeoRoche(A, 5, 4); A.contour("7"); return A; }
  function goutte() { const A = grille(8, 11); A.poly([[4, 0], [1, 6], [7, 6]], "2"); A.ell(4, 7, 3, 3, "2"); A.px(3, 6, "1"); A.px(3, 7, "1"); A.contour("7"); return A; }
  function bar() { const A = grille(20, 9); A.ell(9, 4, 7.5, 3, "a"); A.recolor("a", "A", (x, y) => y <= 2); A.poly([[2, 4], [0, 1], [0, 7]], "A"); A.px(14, 3, "K"); A.ligne(4, 4, 13, 4, "w"); A.contour(); return A; }
  function dorade() { const A = grille(18, 11); A.ell(9, 5, 6.5, 4, "a"); A.poly([[3, 5], [0, 2], [0, 8]], "A"); A.recolor("a", "A", (x, y) => y <= 2); A.rect(13, 2, 1, 4, "y"); A.px(14, 4, "K"); A.px(11, 4, "M"); A.contour(); return A; }
  function granules() { const A = grille(11, 6); [[1, 1], [5, 3], [8, 0], [2, 4]].forEach(([x, y]) => A.rect(x, y, 2, 2, "p")); A.contour(); return A; }
  function huitre() { const A = grille(20, 12); A.ell(10, 7, 8.5, 4.5, "3"); A.ell(10, 5.5, 7.5, 3.2, "2"); for (let x = 3; x < 18; x += 3) A.ligne(x, 4, x + 1, 9, "4"); A.ell(10, 6, 1.6, 1.4, "1"); A.contour("7"); return A; }
  function polypt() { const A = grille(30, 8); polyptere(A, 4, 4, 24); A.contour(); return A; }

  // sous-marin pixel, avec les couleurs du skin équipé
  function subPx(k) {
    const A = grille(40, 22), pal = { ...PAL, c: k.coque, d: k.ombre, b: k.bande, h: k.hublot };
    A.poly([[6, 12], [1, 8], [1, 16]], "d");
    A.ell(20, 13, 15, 6.5, "c"); A.rect(15, 3, 9, 5, "c"); A.ligne(22, 3, 22, 0, "w"); A.ligne(22, 0, 25, 0, "w");
    A.recolor("c", "d", (x, y) => y >= 16); A.recolor("c", "b", (x, y) => y === 13 || y === 14);
    A.ell(20, 10, 2, 2, "h"); A.ell(26, 10, 2, 2, "h"); A.ell(32, 12, 2.6, 2.6, "h");
    A.px(19, 9, "l"); A.px(25, 9, "l"); A.px(31, 11, "l"); A.rect(9, 9, 5, 1, "l");
    A.contour();
    if (k.id === "photo" && photoPx) { // la photo remplace la coque, les hublots et le contour restent
      for (let y = 0; y < 22; y++) for (let x = 0; x < 40; x++) if ("cdb".includes(A.g[y][x])) { const c = photoPx[y * 40 + x]; A.g[y][x] = c; }
    }
    return planche([A], pal);
  }

  // ---------- décors d'arène (192 × 120, tramé à l'ancienne) ----------
  function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function arene(id) {
    const W = 192, H = 120, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d"), r = rnd(id.length * 977 + 13), D = DECORS[id] || DECORS.lac;
    const p = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
    // bandes d'eau avec trame entre deux bandes
    const bandes = D.eau, hb = Math.ceil(H / bandes.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = Math.min(bandes.length - 1, Math.floor(y / hb)), dans = y % hb;
      const col = dans < 3 && k > 0 && (x + y) % 2 ? bandes[k - 1] : bandes[k];
      p(x, y, col);
    }
    // rayons de lumière en diagonale
    for (let k = 0; k < 4; k++) { const x0 = 20 + k * 48; for (let y = 0; y < 70; y++) for (let i = 0; i < 6; i++) if ((x0 + i + y) % 2 === 0 && r() < 0.55 - y / 140) p(x0 + i - y / 2, y, D.rayon); }
    // fond : sable / vase
    for (let x = 0; x < W; x++) { const h = 98 + Math.round(Math.sin(x / 13) * 2 + Math.sin(x / 5) * 1); for (let y = h; y < H; y++) p(x, y, y === h ? D.sol[0] : (x * 7 + y * 3) % 11 === 0 ? D.sol[2] : D.sol[1]); }
    // plateforme du boss (rocher en haut à droite) et du joueur (dune en bas à gauche)
    const ell = (cx, cy, rx, ry, col, col2) => { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) p(x, y, y < cy - ry / 3 && col2 ? col2 : col); };
    if (D.plateformes !== false) { ell(146, 64, 36, 7, D.roche[0], D.roche[1]); ell(146, 67, 30, 3, D.roche[2]); ell(50, 104, 42, 7, D.sol[0], D.sol[2]); }
    if (D.extra) D.extra(p, r, ell);
    // herbiers / roseaux qui montent du fond
    for (let k = 0; k < (D.nAlgues ?? 26); k++) {
      const x0 = Math.floor(r() * W), hh = 18 + Math.floor(r() * 46), col = D.algue[k % D.algue.length];
      if (x0 > 80 && x0 < 112 && hh > 40 && D.plateformes !== false) continue;
      for (let y = 0; y < hh; y++) { const x = Math.round(x0 + Math.sin((y + k * 5) / 7) * 2); p(x, 100 - y, col); if (y % 9 === 4) p(x + 1, 100 - y, col); }
    }
    // cailloux
    for (let k = 0; k < 14; k++) { const x = Math.floor(r() * W), y = 102 + Math.floor(r() * 14); p(x, y, D.roche[1]); p(x + 1, y, D.roche[0]); }
    return cv.toDataURL();
  }
  const DECORS = {
    // labo de physico-chimie : carrelage, bac d'élevage, étagère de flacons colorés, tableau périodique, paillasse pour Balmer
    labo: { plateformes: false, eau: ["#173a3a", "#194040", "#1b4646", "#1d4c4b", "#1f5250", "#215855"], rayon: "#2b6660", sol: ["#8a7a62", "#6b5e4b", "#9c8b70"], roche: ["#3b4a48", "#5a6e6a", "#283432"], algue: ["#3c7a4e", "#4a8f5c"], nAlgues: 8,
      extra(p, r, ell) {
        for (let y = 0; y < 96; y++) for (let x = 0; x < 192; x++) if ((x % 16 === 0 || y % 16 === 0) && (x + y) % 2) p(x, y, "#2a6460");
        // bac d'élevage avec poissons et bulles
        for (let y = 20; y < 62; y++) for (let x = 8; x < 60; x++) p(x, y, x === 8 || x === 59 || y === 20 || y === 61 ? "#c9d6d2" : y < 25 ? "#1d4c4b" : (x + y) % 7 ? "#2c7a8c" : "#3a8fa0");
        for (let x = 9; x < 59; x++) p(x, 25, "#9fd8e0");
        for (let x = 9; x < 59; x++) for (let y = 56; y < 61; y++) p(x, y, (x + y) % 3 ? "#c9b27a" : "#a8915c");
        [[18, 34], [38, 44], [28, 50]].forEach(([x, y], k) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if (Math.abs(i - 2.5) + Math.abs(j - 1) * 1.5 < 3.2) p(x + i, y + j, k % 2 ? "#f5a524" : "#e5482a"); p(x + 6, y, k % 2 ? "#f5a524" : "#e5482a"); p(x + 6, y + 2, k % 2 ? "#f5a524" : "#e5482a"); p(x + 1, y + 1, "#141218"); });
        for (let k = 0; k < 12; k++) { const x = 46 + (k % 3) * 2, y = 28 + k * 2; p(x, y, "#d8f2f4"); }
        // étagère de flacons colorés
        for (let x = 68; x < 124; x++) { p(x, 30, "#8a6a48"); p(x, 31, "#5e4630"); }
        [["#e5482a", 72], ["#7bc96f", 83], ["#f5c542", 95], ["#b98cff", 107], ["#2fd1c1", 117]].forEach(([liq, x], i) => {
          const h = 7 + (i % 3) * 3;
          for (let y = 30 - h; y < 30; y++) for (let dx = 0; dx < 5; dx++) {
            const col = y < 30 - h + 2 ? (dx === 0 || dx === 4 ? null : "#cfe3e0") : y > 30 - h + 4 ? liq : "#cfe3e0";
            if (col) p(x + dx, y, col);
          }
          p(x + 1, 30 - h + 5, "#ffffff");
        });
        // tableau périodique au-dessus de l'étagère
        const cases = ["#e5482a", "#f5a524", "#f5c542", "#7bc96f", "#2fd1c1", "#b98cff"];
        for (let ly = 0; ly < 4; ly++) for (let cx = 0; cx < 9; cx++) {
          if (ly === 0 && cx > 0 && cx < 8) continue;
          const col = cases[(cx + ly * 2) % cases.length];
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) p(70 + cx * 4 + a, 1 + ly * 4 + b, a === 0 && b === 0 ? "#ffffff" : col);
        }
        // paillasse du boss : plateau de bois, pieds, flacon et bec bunsen
        for (let x = 110; x < 184; x++) { p(x, 60, "#c9a06a"); p(x, 61, "#a37b4a"); p(x, 62, "#a37b4a"); p(x, 63, "#5e4630"); }
        [114, 178].forEach(x => { for (let y = 64; y < 100; y++) for (let d = 0; d < 3; d++) p(x + d, y, d === 0 ? "#8a6a48" : "#5e4630"); });
        for (let x = 116; x < 178; x++) p(x, 82, "#5e4630");
        for (let y = 52; y < 60; y++) for (let x = 116; x < 122; x++) if (Math.abs(x - 118.5) <= (y - 50) / 3) p(x, y, y > 55 ? "#7bc96f" : "#cfe3e0");
        for (let y = 54; y < 60; y++) p(174, y, "#8a8a8a"); p(173, 53, "#f5a524"); p(174, 52, "#ff6a3d"); p(175, 53, "#f5a524");
      } },
    mer: { eau: ["#1b2a33", "#182630", "#15222b", "#121e26", "#101a21", "#0d161c"], rayon: "#26394a", sol: ["#6b6146", "#544c36", "#7d7254"], roche: ["#2e3238", "#4a5058", "#1e2126"], algue: ["#2c4f3a", "#3a6448", "#24402f"], nAlgues: 30,
      extra(p, r) { // surface agitée, pluie d'orage
        for (let x = 0; x < 192; x++) { const h = 8 + Math.round(Math.sin(x / 6) * 2 + Math.sin(x / 17) * 2); for (let y = 0; y < h; y++) p(x, y, y === h - 1 ? "#cfd8dc" : "#3a4750"); }
        for (let k = 0; k < 60; k++) { const x = Math.floor(r() * 192), y = 12 + Math.floor(r() * 60); p(x, y, "#3b5266"); p(x - 1, y + 1, "#3b5266"); }
      } },
    ferme: { eau: ["#13201f", "#152523", "#172a27", "#192f2b", "#1b342f", "#1d3933"], rayon: "#264a42", sol: ["#4e4535", "#3c3528", "#5e5440"], roche: ["#2f3a33", "#45544a", "#202822"], algue: ["#30483a"], nAlgues: 6,
      extra(p, r) { // filet de la cage et granulés qui tombent
        for (let y = 4; y < 96; y++) for (let x = 4; x < 188; x++) if ((x - y * 0.5) % 12 < 1 || (x + y * 0.5) % 12 < 1) p(x, y, "#28423b");
        for (let x = 4; x < 188; x++) { p(x, 4, "#5e6e66"); p(x, 5, "#43524b"); }
        for (let k = 0; k < 40; k++) { const x = Math.floor(r() * 192), y = 8 + Math.floor(r() * 80); p(x, y, "#8b5a2b"); }
      } },
    // accueil : coucher de soleil sur l'étang de Thau, mont Saint-Clair, phare, tables à huîtres et cordes de moules
    accueil: { plateformes: false, eau: ["#1d3a36", "#1a3531", "#17302c", "#152b28", "#132724", "#112220"], rayon: "#2b5249", sol: ["#8a7a52", "#6e6141", "#9c8b60"], roche: ["#3a3f3a", "#566056", "#262a26"], algue: ["#2f5a3c", "#3c6e4a", "#28503a"], nAlgues: 18,
      extra(p, r, ell) {
        const ciel = ["#3a2630", "#55302f", "#7a4234", "#a55a38", "#cf7c3c", "#eaa24a"];
        for (let y = 0; y < 30; y++) for (let x = 0; x < 192; x++) { const k = Math.min(5, Math.floor(y / 5)), d = y % 5; p(x, y, d < 2 && k > 0 && (x + y) % 2 ? ciel[k - 1] : ciel[k]); }
        ell(128, 29, 11, 11, "#f8d27c"); ell(128, 29, 7, 7, "#fde7a8");
        for (let x = 0; x < 192; x++) { // mont Saint-Clair à gauche, avec ses maisons
          const h = Math.round(13 * Math.exp(-(((x - 34) / 30) ** 2)) + 2 * Math.exp(-(((x - 70) / 14) ** 2)));
          for (let y = 30 - h; y < 30; y++) p(x, y, "#2c1d24");
          if (x % 6 === 2 && h > 5) p(x, 31 - h + 2, "#f0b860");
        }
        for (let x = 150; x < 192; x++) p(x, 29, "#2c1d24"); // jetée et phare
        for (let y = 12; y < 29; y++) for (let x = 170; x < 174; x++) p(x, y, y % 6 < 3 ? "#efece6" : "#c0392b");
        for (let x = 169; x < 175; x++) p(x, 11, "#2c1d24"); p(171, 10, "#fde7a8"); p(172, 10, "#fde7a8");
        for (let k = 0; k < 2; k++) { const x0 = 82 + k * 72; for (let x = x0; x < x0 + 9; x++) p(x, 28, "#2c1d24"); for (let x = x0 + 1; x < x0 + 8; x++) p(x, 29, "#2c1d24"); p(x0 + 4, 24, "#2c1d24"); p(x0 + 4, 25, "#2c1d24"); p(x0 + 4, 26, "#2c1d24"); p(x0 + 4, 27, "#2c1d24"); }
        for (let x = 0; x < 192; x++) { // surface et reflets du soleil
          const y = 30 + (Math.sin(x / 5) > 0.6 ? 1 : 0); p(x, 30, "#c8d6cc"); p(x, y + 1, "#7fa59a");
          if (Math.abs(x - 128) < 14 && (x * 3) % 5 < 2) p(x, 33 + (x % 3), "#f8d27c");
        }
        [[22, 70], [96, 150]].forEach(([a, b]) => { // tables conchylicoles : poutre, pieux, cordes d'huîtres
          for (let x = a; x < b; x++) { p(x, 36, "#5a4632"); p(x, 37, "#3e3022"); }
          for (let x = a + 2; x < b; x += 16) for (let y = 30; y < 99; y++) p(x, y, "#3e3022");
          for (let x = a + 6; x < b - 2; x += 6) { const l = 26 + ((x * 7) % 14); for (let y = 38; y < 38 + l; y++) { p(x, y, "#556b5c"); if (y % 4 === 0) { p(x - 1, y, "#8f8d80"); p(x + 1, y + 1, "#6f6d62"); } } }
        });
        for (let k = 0; k < 30; k++) { const x = Math.floor(r() * 192), y = 40 + Math.floor(r() * 50); if ((x + y) % 3 === 0) p(x, y, "#3c6a5e"); } // bulles
      } },
    lac: { eau: ["#0a1312", "#0d1a18", "#10211e", "#132824", "#16302a", "#1a372f"], rayon: "#20453b", sol: ["#4a4330", "#3a3424", "#5a5139"], roche: ["#2b2a33", "#3e3c49", "#1d1c23"], algue: ["#2f4a26", "#3d5e2f", "#26401f"] },
  };

  // ---------- fiches des boss ----------
  // attaques : deg [min, max] ; lourde : choisie surtout après une mauvaise réponse ; etat : effet infligé (probabilité p)
  const BOSS = {
    spocidius: {
      nom: "Dark Spocidius", prof: "Gérard Spocito", court: "Spocidius", matiere: "biogestion", pv: 260, force: 1, arene: "lac", rang: 1,
      intro: "Dark Spocidius sort des roseaux, une perche à la main. « Je suis ton professeur… de biogestion. »",
      desc: "Seigneur du côté obscur de la pêche. Il lance des éclairs chargés de leurres et des équations de biogestion.",
      phases: [
        { seuil: 1, attaques: [
          { nom: "Éclair à leurres", deg: [9, 13], fx: "eclair", etat: { id: "hamecon", p: 0.35 } },
          { nom: "Coup de perche", deg: [7, 11], fx: "perche" },
          { nom: "Équation surprise", deg: [12, 18], fx: "equations", lourde: true } ] },
        { seuil: 0.5, cri: "La capuche s'illumine. « Ressens la puissance du côté obscur de la pêche ! »", attaques: [
          { nom: "Tempête d'équations", deg: [14, 20], fx: "equations", lourde: true },
          { nom: "Ration imposée", deg: [8, 12], fx: "equations", etat: { id: "equation", p: 1 } },
          { nom: "Éclair à leurres", deg: [11, 15], fx: "eclair", etat: { id: "hamecon", p: 0.5 } } ] },
        { seuil: 0.25, cri: "« Pouvoir… illimité… d'indice de conversion ! »", attaques: [
          { nom: "Déluge de leurres", deg: [18, 26], fx: "eclair", lourde: true, etat: { id: "hamecon", p: 0.6 } },
          { nom: "Perche de l'Empereur", deg: [14, 20], fx: "perche" },
          { nom: "Bilan de cheptel", deg: [12, 16], fx: "equations", etat: { id: "equation", p: 1 } } ] },
      ],
      victoire: "Spocidius pose sa perche. « Bien… très bien. Ta biogestion est complète. »",
      defaite: "Spocidius ricane. « Tu sous-estimes le pouvoir de l'indice de conversion. »",
    },
    balmer: {
      nom: "Balmer-Z", prof: "Wilfried Balmer", court: "Balmer-Z", matiere: "physico", pv: 300, force: 1.15, arene: "labo", rang: 2, dernierSouffle: true,
      intro: "Les néons du labo grésillent. Balmer-Z sort de derrière la paillasse, une poignée de zéolithe à la main. « On va parler d'échange d'ions. »",
      desc: "Maître de la physico-chimie et du labo. Zéolithe en pleine figure, équations de physique, et à 1 PV un retour d'eau qui met tout le monde à 1 PV.",
      phases: [
        { seuil: 1, attaques: [
          { nom: "Jet de zéolithe", deg: [9, 13], fx: "zeolithe", etat: { id: "aveugle", p: 0.35 } },
          { nom: "Douche d'eau osmosée", deg: [8, 12], fx: "gouttes" },
          { nom: "Équation de physique", deg: [12, 18], fx: "equations", lourde: true } ] },
        { seuil: 0.5, cri: "Balmer-Z remonte ses manches. « Sortez une feuille, interrogation surprise. »", attaques: [
          { nom: "Avalanche de zéolithe", deg: [14, 20], fx: "zeolithe", lourde: true, etat: { id: "aveugle", p: 0.5 } },
          { nom: "Tableau d'équations", deg: [11, 15], fx: "equations", etat: { id: "equation", p: 0.6 } },
          { nom: "Douche d'eau osmosée", deg: [10, 14], fx: "gouttes" } ] },
        { seuil: 0.25, cri: "L'eau se met à bouillir autour de lui. « La dureté de l'eau monte. »", attaques: [
          { nom: "Pluie de zéolithe", deg: [18, 26], fx: "zeolithe", lourde: true, etat: { id: "aveugle", p: 0.6 } },
          { nom: "Équation finale", deg: [14, 20], fx: "equations" },
          { nom: "Douche d'eau osmosée", deg: [12, 16], fx: "gouttes" } ] },
      ],
      souffle: "Balmer-Z tient à 1 PV… et renvoie ton attaque avec un retour d'eau : tout le monde tombe à 1 PV. La prochaine réponse décide de tout.",
      victoire: "Les couleurs reviennent. Balmer-Z range sa zéolithe. « Correct. Vous pouvez sortir. »",
      defaite: "Balmer-Z essuie ses lunettes imaginaires. « Revoyez la chimie de l'eau pour la prochaine fois. »",
    },
    moulard: {
      nom: "Félix la Tempête", prof: "Félix Moulard", court: "Félix", matiere: "bio", pv: 340, force: 1.25, arene: "mer", rang: 3,
      intro: "Félix la Tempête surgit d'un banc de dorades, tout sourire. « Aujourd'hui, la mer est… émotive. »",
      desc: "Biologie des poissons. Son humeur change à chaque tour, et il lance des tempêtes émotionnelles, des bancs de bars et de dorades.",
      humeurs: [
        { id: "joie", nom: "Joyeux", txt: "il regagne 12 PV quand tu te trompes" },
        { id: "colere", nom: "En colère", txt: "ses attaques font 30 % de dégâts en plus" },
        { id: "melancolie", nom: "Mélancolique", txt: "ses attaques vident 2 crans de ton Turbo" },
        { id: "serein", nom: "Serein", txt: "rien de spécial ce tour" } ],
      emotions: ["Joie", "Colère", "Nostalgie", "Stress", "Euphorie", "Doute", "Fierté"],
      phases: [
        { seuil: 1, attaques: [
          { nom: "Tempête émotionnelle", deg: [11, 16], fx: "tempete", lourde: true },
          { nom: "Banc de bars", deg: [8, 12], fx: "bars" },
          { nom: "Banc de dorades", deg: [8, 12], fx: "dorades" } ] },
        { seuil: 0.5, cri: "Le ciel se couvre. « Je sens monter une tempête… émotionnelle. »", attaques: [
          { nom: "Grande marée des sentiments", deg: [15, 21], fx: "tempete", lourde: true },
          { nom: "Bancs mêlés", deg: [11, 15], fx: "bancs" },
          { nom: "Dorade royale", deg: [10, 14], fx: "dorades" } ] },
        { seuil: 0.25, cri: "Les éclairs zèbrent la surface. « Tous les bancs, avec moi ! »", attaques: [
          { nom: "Tempête parfaite", deg: [19, 26], fx: "tempete", lourde: true },
          { nom: "Mur de bars", deg: [13, 18], fx: "bars" },
          { nom: "Bancs mêlés", deg: [13, 18], fx: "bancs" } ] },
      ],
      victoire: "Félix éclate de rire. « Belle plongée ! La tempête est passée. »",
      defaite: "Félix sourit. « Les bars ont gagné cette fois. Reviens quand la mer sera calme. »",
    },
    peigon: {
      nom: "Jean le Nourricier", prof: "Jean Peigon", court: "Jean", matiere: "tout", pv: 400, force: 1.35, arene: "ferme", rang: 4,
      intro: "Jean le Nourricier arrive avec un seau de granulés. Derrière lui, des polyptères affamés. Questions sur toutes les matières.",
      desc: "Boss final, toutes matières. Pluie de granulés qui te gave, charges de polyptères, et il se ressert pour regagner des PV.",
      phases: [
        { seuil: 1, attaques: [
          { nom: "Pluie de granulés", deg: [8, 12], fx: "granules", etat: { id: "gave", p: 0.35 } },
          { nom: "Morsure de polyptère", deg: [12, 16], fx: "polypteres", coups: 1, lourde: true },
          { nom: "Repas du chef", deg: [5, 8], fx: "granules", soin: 15 } ] },
        { seuil: 0.5, cri: "Jean secoue le seau. « C'est l'heure du repas ! »", attaques: [
          { nom: "Charge de polyptères", deg: [16, 22], fx: "polypteres", coups: 3, lourde: true },
          { nom: "Suralimentation", deg: [9, 13], fx: "granules", etat: { id: "gave", p: 0.7 } },
          { nom: "Repas du chef", deg: [6, 9], fx: "granules", soin: 20 } ] },
        { seuil: 0.25, cri: "Tous les polyptères sortent de la vase en même temps.", attaques: [
          { nom: "Banc de polyptères", deg: [20, 28], fx: "polypteres", coups: 5, lourde: true },
          { nom: "Grand nourrissage", deg: [14, 19], fx: "granules", etat: { id: "gave", p: 0.5 } },
          { nom: "Repas du chef", deg: [6, 9], fx: "granules", soin: 25 } ] },
      ],
      victoire: "Jean pose son seau. « Bien nourri, bien révisé. Tu as fini l'arène. »",
      defaite: "Jean rit. « Trop de granulés, pas assez de révisions. »",
    },
  };

  // mini-boss : manche 1 des raids (chef = le boss qui arrive ensuite)
  const MINIS = {
    perche: {
      nom: "Perche Sith", court: "La Perche Sith", chef: "spocidius", matiere: "biogestion", pv: 120, force: 0.8, arene: "lac",
      intro: "Une perche énorme sort des roseaux, capuche sur la tête. Elle garde le passage pour son maître.",
      desc: "Le lieutenant de Dark Spocidius. Coups de nageoire et leurres empoisonnés.",
      phases: [{ seuil: 1, attaques: [
        { nom: "Coup de nageoire", deg: [6, 9], fx: "perche" },
        { nom: "Leurre empoisonné", deg: [7, 10], fx: "eclair", etat: { id: "hamecon", p: 0.4 } },
        { nom: "Calcul de ration", deg: [9, 13], fx: "equations", lourde: true } ] }],
      victoire: "La Perche Sith file dans la vase. Les roseaux s'écartent : son maître arrive.",
      defaite: "La Perche Sith garde le passage. Personne n'atteindra Spocidius aujourd'hui.",
    },
    golem: {
      nom: "Golem de zéolithe", court: "Le Golem", chef: "balmer", matiere: "physico", pv: 140, force: 0.85, arene: "labo",
      intro: "Le sac de zéolithe du labo se met à bouger. Un golem de cailloux poreux se lève et bloque la porte.",
      desc: "Le lieutenant de Balmer-Z. Il se lance lui-même au visage, morceau par morceau.",
      phases: [{ seuil: 1, attaques: [
        { nom: "Éclat de zéolithe", deg: [6, 10], fx: "zeolithe", etat: { id: "aveugle", p: 0.3 } },
        { nom: "Échange d'ions", deg: [7, 10], fx: "gouttes" },
        { nom: "Équation de dosage", deg: [10, 14], fx: "equations", lourde: true } ] }],
      victoire: "Le Golem s'effondre en tas de gravier. Derrière lui, la porte du labo s'ouvre.",
      defaite: "Le Golem se reforme, grain par grain. Le labo reste fermé.",
    },
    dorade: {
      nom: "Dorade de la Tempête", court: "La Dorade", chef: "moulard", matiere: "bio", pv: 150, force: 0.9, arene: "mer",
      intro: "Le ciel se couvre. Une dorade royale géante surgit des vagues, un nuage d'orage au-dessus de la tête.",
      desc: "Le lieutenant de Félix la Tempête. Bancs de bars, dorades et petites tempêtes.",
      emotions: ["Rafale de stress", "Vague de doute", "Coup de blues", "Bourrasque de trac"],
      phases: [{ seuil: 1, attaques: [
        { nom: "Banc de bars", deg: [6, 9], fx: "bars" },
        { nom: "Dorades en piqué", deg: [7, 11], fx: "dorades" },
        { nom: "Petite tempête", deg: [10, 14], fx: "tempete", lourde: true } ] }],
      victoire: "La Dorade replonge et le nuage se déchire. Au large, une tempête bien plus grosse approche.",
      defaite: "La Dorade tourne autour de l'équipe. La mer reste trop agitée pour avancer.",
    },
    polygeant: {
      nom: "Polyptère géant", court: "Le Polyptère", chef: "peigon", matiere: "tout", pv: 160, force: 0.95, arene: "ferme",
      intro: "L'eau du bassin se trouble. Un polyptère long comme une barque remonte du fond, la bouche grande ouverte.",
      desc: "Le lieutenant de Jean le Nourricier. Il mord, ondule et avale tout ce qui tombe.",
      phases: [{ seuil: 1, attaques: [
        { nom: "Morsure de fond", deg: [7, 10], fx: "polypteres", coups: 1 },
        { nom: "Granulés recrachés", deg: [6, 9], fx: "granules", etat: { id: "gave", p: 0.4 } },
        { nom: "Ondulation géante", deg: [11, 15], fx: "polypteres", coups: 3, lourde: true } ] }],
      victoire: "Le Polyptère retourne dans la vase, repu. Un seau de granulés s'approche du bord.",
      defaite: "Le Polyptère avale la dernière bulle d'oxygène. Fin du nourrissage.",
    },
  };
  const SPRITES = { spocidius, balmer, moulard: felix, peigon: jean, perche: percheSith, golem, dorade: doradeTempete, polygeant: polyGeant }; // fonction (frame, phase, attaque) → grille

  const cache = {};
  function feuille(id, phase) { // idle 0, idle 1, attaque
    const k = id + phase; if (cache[k]) return cache[k];
    const f = SPRITES[id]; if (!f) return null;
    return (cache[k] = planche([f(0, phase), f(1, phase), f(0, phase, true)]));
  }
  const mini = {};
  const sprite = nom => mini[nom] || (mini[nom] = planche([{ leurre, perchette, zeolithe, goutte, bar, dorade, granules, huitre, polyptere: polypt }[nom]()]));
  const fonds = {};
  const fond = id => fonds[id] || (fonds[id] = arene(id));
  const subs = {};
  const sousMarin = k => subs[k.id] || (subs[k.id] = subPx(k));
  let photoPx = null;
  function setPhoto(url) { // décode la photo (40 × 22) pour le sous-marin pixel
    delete subs.photo; photoPx = null;
    if (!url) return Promise.resolve();
    return new Promise(ok => {
      const im = new Image();
      im.onload = () => {
        const cv = document.createElement("canvas"); cv.width = 40; cv.height = 22; const c = cv.getContext("2d");
        c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, 40, 22);
        const d = c.getImageData(0, 0, 40, 22).data;
        photoPx = Array.from({ length: 880 }, (_, i) => `rgb(${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]})`);
        delete subs.photo; ok();
      };
      im.onerror = () => ok(); im.src = url;
    });
  }

  window.BOSS = { liste: BOSS, minis: MINIS, feuille, sprite, fond, sousMarin, setPhoto, PAL };
})();
