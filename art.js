// Illustrations de Plongée : style autocollant, contour épais encre, palette Graphite & safran (safran, indigo, graphite).
(function () {
  const O = "#0e0e0d";           // contour
  const L = "#6e7bff", L2 = "#4a55c9", L3 = "#b8bfff";   // indigo (contre)
  const Y = "#f5a524", Y2 = "#b87a12", Y3 = "#fad08a";   // safran (accent)
  const N = "#2a2927", N2 = "#1f1e1c", N3 = "#4a4843";   // graphite
  const B = "#f1efea";
  const st = `stroke="${O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  let uid = 0;

  // ---------- sous-marin (vue de profil, tourné vers la droite) ----------
  const SKINS = [
    { id: "corail", nom: "Safran", prix: 0, coque: Y, ombre: Y2, bande: N, hublot: L3, motif: "" },
    { id: "recif", nom: "Indigo", prix: 80, coque: L, ombre: L2, bande: Y, hublot: B, motif: "" },
    { id: "ecume", nom: "Écume", prix: 150, coque: B, ombre: "#bdb9b0", bande: Y, hublot: L3, motif: "" },
    { id: "encre", nom: "Encre", prix: 220, coque: N3, ombre: N, bande: L, hublot: Y3, motif: "lueur" },
    { id: "balise", nom: "Balise", prix: 320, coque: Y, ombre: Y2, bande: O, hublot: B, motif: "rayures" },
    { id: "pois", nom: "Pois", prix: 450, coque: L, ombre: L2, bande: B, hublot: B, motif: "pois" },
    { id: "nacre", nom: "Nacre", prix: 650, coque: "#f6f2ec", ombre: "#c9c1b6", bande: L, hublot: L3, motif: "or" },
    { id: "photo", nom: "Ma photo", prix: 0, quiz: true, coque: "#4a4843", ombre: "#2a2927", bande: "#2a2927", hublot: L3, motif: "photo" },
  ];
  function sub(skinId = "corail", w = 200) {
    const k = SKINS.find(s => s.id === skinId) || SKINS[0], id = "sb" + uid++;
    const motif = k.motif === "rayures" ? `<g clip-path="url(#${id})">${[50, 76, 102, 128, 154].map(x => `<path d="M${x} 30l-26 70h12l26 -70z" fill="${O}"/>`).join("")}</g>`
      : k.motif === "pois" ? `<g clip-path="url(#${id})" fill="${B}">${[[60, 52], [84, 82], [104, 50], [140, 84], [166, 56], [72, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join("")}</g>`
      : k.motif === "photo" ? (window.PHOTO_SKIN ? `<g clip-path="url(#${id})"><image href="${window.PHOTO_SKIN}" x="34" y="38" width="144" height="56" preserveAspectRatio="xMidYMid slice" style="image-rendering:pixelated"/></g>` : `<text x="106" y="72" text-anchor="middle" font-size="18" font-weight="700" fill="${B}" font-family="Satoshi, sans-serif">Photo</text>`)
      : k.motif === "or" ? `<path d="M56 50q40 -10 96 -4" stroke="#ffffff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>` : "";
    const lueur = k.motif === "lueur" ? `<path d="M178 62l32 -16v32z" fill="${L3}" opacity=".35"/>` : "";
    return `<svg viewBox="0 0 210 120" width="${w}" class="art sub" role="img" aria-label="Sous-marin ${k.nom}">
      <defs><clipPath id="${id}"><rect x="34" y="38" width="144" height="56" rx="28"/></clipPath></defs>${lueur}
      <path d="M30 66l-14 -16q-6 4 -4 16q-2 12 4 16z" fill="${k.ombre}" ${st}/>
      <path d="M48 42l-16 -14h22z" fill="${k.ombre}" ${st}/><path d="M48 90l-16 14h22z" fill="${k.ombre}" ${st}/>
      <path d="M90 40v-15q0 -7 7 -7h30q7 0 7 7v15" fill="${k.coque}" ${st}/>
      <path d="M124 18v-12h14" fill="none" ${st}/>
      <rect x="34" y="38" width="144" height="56" rx="28" fill="${k.coque}" ${st}/>
      <g clip-path="url(#${id})"><rect x="30" y="74" width="150" height="24" fill="${k.ombre}"/><rect x="30" y="60" width="150" height="9" fill="${k.bande}"/></g>${motif}
      <rect x="34" y="38" width="144" height="56" rx="28" fill="none" ${st}/>
      ${[[112, 52], [138, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${k.hublot}" ${st} stroke-width="3.5"/><path d="M${x - 3} ${y - 3}q2 -3 5 -2" stroke="${B}" stroke-width="2" fill="none" stroke-linecap="round"/>`).join("")}
      <circle cx="166" cy="62" r="11" fill="${k.hublot}" ${st}/><path d="M161 57q3 -4 8 -3" stroke="${B}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M56 50q8 -6 22 -7" stroke="${B}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>
    </svg>`;
  }

  // ---------- créatures de l'aquarium ----------
  const yeux = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${B}" ${st} stroke-width="3"/><circle cx="${x - 1}" cy="${y}" r="${r * 0.45}" fill="${O}"/>`;
  const CREA = {
    poisson: { nom: "Petit poisson", seuil: 0, svg: `<path d="M86 40l22 -16v32z" fill="${L2}" ${st}/><ellipse cx="54" cy="40" rx="34" ry="22" fill="${L}" ${st}/><path d="M40 19q14 -12 30 -2" fill="${L2}" ${st}/><path d="M28 48q26 12 56 0" fill="none" stroke="${L3}" stroke-width="5" stroke-linecap="round"/><path d="M62 40q8 6 4 14" fill="none" ${st} stroke-width="3"/>${yeux(36, 34)}` },
    loup: { nom: "Loup (bar)", seuil: 4, svg: `<path d="M92 40l20 -14l-6 14l6 14z" fill="#6f8ba8" ${st}/><path d="M14 42q8 -20 46 -20q28 0 36 18q-8 18 -36 18q-38 0 -46 -16z" fill="#c6d6e6" ${st}/><path d="M44 23l8 -12l8 12M62 23l10 -9l8 11" fill="#6f8ba8" ${st} stroke-width="3"/><path d="M18 46q40 8 74 -4" fill="none" stroke="#6f8ba8" stroke-width="3"/>${yeux(28, 36, 4.5)}` },
    crevette: { nom: "Crevette", seuil: 10, svg: `<path d="M22 40q4 -26 40 -24q30 2 34 26q2 16 -16 20" fill="none" stroke="${Y2}" stroke-width="22" stroke-linecap="round"/><path d="M22 40q4 -26 40 -24q30 2 34 26q2 16 -16 20" fill="none" stroke="${Y}" stroke-width="15" stroke-linecap="round"/><path d="M50 20v14M64 18v14M78 24v12" stroke="${Y2}" stroke-width="3"/><path d="M76 62l-8 12h20z" fill="${Y2}" ${st} stroke-width="3"/><path d="M20 34q-10 -22 -16 -26M20 36q-14 -6 -18 6" fill="none" ${st} stroke-width="2.5"/>${yeux(24, 32, 4)}` },
    meduse: { nom: "Méduse", seuil: 18, svg: `<path d="M38 46q-4 18 4 30M52 48q4 16 -2 28M66 48q-4 16 4 28M80 46q4 18 -4 30" fill="none" stroke="${L2}" stroke-width="4" stroke-linecap="round"/><path d="M26 46q0 -38 34 -38q34 0 34 38q-8 6 -17 0q-8 6 -17 0q-9 6 -17 0q-9 6 -17 0z" fill="${L3}" ${st}/><path d="M40 22q8 -8 20 -8" stroke="${B}" stroke-width="4" fill="none" stroke-linecap="round"/>${yeux(50, 32, 3.5)}${yeux(68, 32, 3.5)}` },
    crabe: { nom: "Crabe", seuil: 28, svg: `<path d="M30 54l-14 12M34 60l-10 14M90 54l14 12M86 60l10 14" ${st} stroke-width="4"/><path d="M24 38q-14 -6 -12 -20q12 -2 16 8l-6 4" fill="${Y}" ${st}/><path d="M96 38q14 -6 12 -20q-12 -2 -16 8l6 4" fill="${Y}" ${st}/><ellipse cx="60" cy="48" rx="34" ry="20" fill="${Y}" ${st}/><path d="M36 56q24 10 48 0" stroke="${Y2}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 30v-10M70 30v-10" ${st} stroke-width="3"/>${yeux(50, 18, 4.5)}${yeux(70, 18, 4.5)}` },
    tortue: { nom: "Tortue", seuil: 40, svg: `<path d="M36 54l-14 14l18 -2zM80 54l16 14l-18 -2zM34 30l-14 -12l18 0zM82 30l16 -12l-18 0z" fill="${L2}" ${st} stroke-width="3"/><path d="M96 40q16 -6 18 4q-4 10 -18 4" fill="${L}" ${st}/><ellipse cx="58" cy="42" rx="38" ry="24" fill="${L2}" ${st}/><path d="M58 22l12 8v14l-12 8l-12 -8v-14zM34 32l12 -2M82 32l-12 -2M34 52l12 -2M82 52l-12 -2" fill="${L}" ${st} stroke-width="3"/>${yeux(106, 40, 3)}` },
    raie: { nom: "Raie", seuil: 55, svg: `<path d="M74 44q20 6 44 24" fill="none" ${st} stroke-width="3"/><path d="M8 40q28 -34 52 -34q24 0 52 34q-30 10 -52 28q-22 -18 -52 -28z" fill="${N3}" ${st}/><path d="M30 38q30 -10 60 0" fill="none" stroke="${L}" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>${yeux(48, 26, 3.5)}${yeux(72, 26, 3.5)}` },
    pieuvre: { nom: "Pieuvre", seuil: 75, svg: `${[22, 38, 54, 70, 86].map((x, i) => `<path d="M${x + 6} 46q${i % 2 ? 8 : -8} 16 ${i % 2 ? -6 : 6} 28" fill="none" stroke="${O}" stroke-width="13" stroke-linecap="round"/><path d="M${x + 6} 46q${i % 2 ? 8 : -8} 16 ${i % 2 ? -6 : 6} 28" fill="none" stroke="${L2}" stroke-width="7" stroke-linecap="round"/>`).join("")}<path d="M24 48q-4 -42 36 -42q40 0 36 42z" fill="${L}" ${st}/><circle cx="44" cy="22" r="3" fill="${Y}"/><circle cx="76" cy="18" r="4" fill="${Y}"/>${yeux(48, 36, 5.5)}${yeux(72, 36, 5.5)}` },
    baleine: { nom: "Baleine", seuil: 100, svg: `<path d="M100 34l14 -18q4 10 -2 18q8 4 6 14z" fill="${N}" ${st}/><path d="M8 44q0 -30 46 -30q40 0 50 24q-10 26 -50 26q-46 0 -46 -20z" fill="${N3}" ${st}/><path d="M12 50q30 14 76 2" fill="none" stroke="${B}" stroke-width="3"/><path d="M18 56l60 -2" stroke="${B}" stroke-width="2" stroke-dasharray="4 5"/><path d="M40 12q-4 -10 0 -10M40 12q4 -10 10 -8" fill="none" stroke="${L}" stroke-width="3" stroke-linecap="round"/>${yeux(26, 36, 4)}` },
  };
  function crea(id, w = 120, verrou = false) {
    const c = CREA[id];
    const g = verrou ? `<g opacity=".9" filter="url(#ombre-${id})">${c.svg}</g><defs><filter id="ombre-${id}"><feColorMatrix type="matrix" values="0 0 0 0 0.11  0 0 0 0 0.2  0 0 0 0 0.33  0 0 0 1 0"/></filter></defs>` : c.svg;
    return `<svg viewBox="0 0 120 84" width="${w}" class="art crea" role="img" aria-label="${verrou ? "Créature à débloquer" : c.nom}">${g}</svg>`;
  }

  // ---------- logo : un hublot avec un poisson ----------
  function logo(h = 40, texte = true) {
    return `<span class="logo"><svg viewBox="0 0 64 64" height="${h}" role="img" aria-label="Plongée">
      <circle cx="32" cy="32" r="28" fill="${Y}" ${st}/><circle cx="32" cy="32" r="19" fill="${L}" ${st}/>
      ${[0, 90, 180, 270].map(a => `<circle cx="${32 + 23.5 * Math.cos(a * Math.PI / 180)}" cy="${32 + 23.5 * Math.sin(a * Math.PI / 180)}" r="2.4" fill="${O}"/>`).join("")}
      <path d="M17 36q8 -10 18 -6l6 -5v14l-6 -4q-10 4 -18 1z" fill="${B}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><circle cx="23" cy="33.5" r="1.6" fill="${O}"/>
      <path d="M23 21q6 -5 14 -3" stroke="${B}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/></svg>${texte ? `<b>Plongée</b>` : ""}</span>`;
  }

  // ---------- emblèmes des sites ----------
  const EMB = {
    physico: `<path d="M50 24h20M54 24v18L38 72q-3 6 4 6h36q7 0 4 -6L66 42V24" fill="${B}" ${st}/><path d="M44 62h32l6 10q2 6 -4 6H42q-6 0 -4 -6z" fill="${L}" ${st} stroke-width="0"/><path d="M38 72q-3 6 4 6h36q7 0 4 -6L66 42V24h-12v18z" fill="none" ${st}/><circle cx="56" cy="68" r="3.5" fill="${Y}"/><circle cx="66" cy="62" r="2.5" fill="${Y}"/><circle cx="62" cy="52" r="2" fill="${O}"/>`,
    biogestion: `<rect x="30" y="56" width="12" height="22" rx="3" fill="${Y}" ${st}/><rect x="48" y="44" width="12" height="34" rx="3" fill="${Y}" ${st}/><rect x="66" y="34" width="12" height="44" rx="3" fill="${Y}" ${st}/><path d="M42 30q12 -12 28 -6l8 -6v20l-8 -6q-16 6 -28 -2z" fill="${L}" ${st}/><circle cx="50" cy="27" r="2.2" fill="${O}"/>`,
    bio: `<path d="M26 54q16 -22 40 -16l14 -10v32l-14 -10q-24 6 -40 4z" fill="${L}" ${st}/><path d="M40 46h26M46 40v14M54 39v16M62 40v12" stroke="${B}" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="48" r="2.4" fill="${O}"/><circle cx="74" cy="34" r="12" fill="none" stroke="${Y}" stroke-width="6"/><circle cx="74" cy="34" r="12" fill="none" ${st} stroke-width="2.5"/><path d="M82 43l10 10" stroke="${O}" stroke-width="8" stroke-linecap="round"/><path d="M82 43l10 10" stroke="${Y}" stroke-width="4" stroke-linecap="round"/>`,
  };
  function embleme(id, w = 72) {
    return `<svg viewBox="0 0 104 104" width="${w}" class="art emb" role="img" aria-hidden="true"><circle cx="52" cy="52" r="48" fill="${N}" ${st}/><circle cx="52" cy="52" r="40" fill="none" stroke="${N3}" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/>${EMB[id]}</svg>`;
  }

  // ---------- pictos de niveau ----------
  const PICTO = {
    cours: `<path d="M10 14q8 -4 16 0v20q-8 -4 -16 0zM26 14q8 -4 16 0v20q-8 -4 -16 0z" fill="${B}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`,
    calc: `<rect x="13" y="8" width="26" height="32" rx="4" fill="${B}" stroke="${O}" stroke-width="3"/><rect x="17" y="12" width="18" height="7" rx="1.5" fill="${L}"/><g fill="${O}">${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${17 + c * 6.5}" y="${23 + r * 5.5}" width="4" height="3.5" rx="1"/>`).join("")).join("")}</g>`,
    boss: `<path d="M12 32q-2 -24 14 -24q16 0 14 24" fill="${B}" stroke="${O}" stroke-width="3"/><path d="M14 32q-4 8 -8 8M20 33q0 8 -4 11M26 33v11M32 33q0 8 4 11M38 32q4 8 8 8" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="21" cy="22" r="3" fill="${O}"/><circle cx="31" cy="22" r="3" fill="${O}"/>`,
    verrou: `<rect x="15" y="22" width="22" height="17" rx="4" fill="${N3}" stroke="${O}" stroke-width="3"/><path d="M19 22v-5q0 -7 7 -7q7 0 7 7v5" fill="none" stroke="${O}" stroke-width="3"/>`,
  };
  const picto = (id, w = 40) => `<svg viewBox="0 0 52 48" width="${w}" aria-hidden="true">${PICTO[id]}</svg>`;

  // ---------- petits objets d'interface ----------
  const perle = (w = 22) => `<svg viewBox="0 0 24 24" width="${w}" aria-hidden="true" class="perle"><circle cx="12" cy="12" r="9" fill="${L}" stroke="${O}" stroke-width="2.5"/><circle cx="9" cy="9" r="2.6" fill="${L3}"/></svg>`;
  const etoile = (on = true, w = 26) => `<svg viewBox="0 0 26 26" width="${w}" aria-hidden="true" class="etoile ${on ? "on" : ""}"><path d="M13 2.5l3.2 6.6 7.2 1-5.2 5 1.3 7.2L13 18.9l-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" fill="${on ? L : N}" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
  const vague = (w = 20) => `<svg viewBox="0 0 24 24" width="${w}" aria-hidden="true"><path d="M3 14q3 -4 6 0t6 0t6 0M3 19q3 -4 6 0t6 0t6 0" fill="none" stroke="${L}" stroke-width="2.5" stroke-linecap="round"/><circle cx="12" cy="6" r="3" fill="${Y}" stroke="${O}" stroke-width="2"/></svg>`;

  function decorBac() {
    const algue = (x, h, c) => `<path d="M${x} 380q-18 ${-h * .3} 0 ${-h * .6}q16 ${-h * .2} -2 ${-h}" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`;
    return `<svg class="decor" viewBox="0 0 800 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      ${algue(60, 220, L2)}${algue(92, 150, "#353d99")}${algue(700, 260, L2)}${algue(736, 170, "#353d99")}${algue(470, 120, "#353d99")}
      <path d="M150 380q10 -60 70 -64q60 4 66 64z" fill="${N3}" ${st}/><path d="M560 380q6 -40 50 -42q44 2 50 42z" fill="${N}" ${st}/><path d="M250 380q4 -24 30 -26q26 2 30 26z" fill="${N}" ${st}/>
      ${[[640, 120, 9], [652, 86, 6], [632, 58, 11], [180, 90, 7], [192, 60, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${N3}" stroke-width="3"/>`).join("")}</svg>`;
  }
  window.ART = { decorBac, SKINS, CREA, sub, crea, logo, embleme, picto, perle, etoile, vague, C: { O, L, L2, L3, Y, Y2, Y3, N, N2, N3, B } };
})();
