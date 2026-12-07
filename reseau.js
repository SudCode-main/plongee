// Salons de raid en temps réel. En ligne : Supabase Realtime (broadcast + presence, sans table).
// Sans Supabase (config vide) : BroadcastChannel, pour jouer à plusieurs onglets sur le même ordinateur.
(() => {
"use strict";
function salon(code, moi, { message, membres }) {
  const sb = window.COMPTE?.sb;
  if (sb) {
    const ch = sb.channel("plongee-raid-" + code, { config: { broadcast: { self: false }, presence: { key: moi.id } } });
    ch.on("broadcast", { event: "m" }, ({ payload }) => message(payload));
    ch.on("presence", { event: "sync" }, () => membres(Object.values(ch.presenceState()).map(l => l[0])));
    ch.subscribe(async st => { if (st === "SUBSCRIBED") await ch.track(moi); });
    return {
      en_ligne: true,
      envoyer(t, d) { ch.send({ type: "broadcast", event: "m", payload: { t, d, de: moi.id } }); },
      maj(m) { Object.assign(moi, m); ch.track(moi); },
      fermer() { ch.untrack(); sb.removeChannel(ch); },
    };
  }
  const bc = new BroadcastChannel("plongee-raid-" + code), vus = {};
  let signature = "";
  const publier = () => {
    const now = Date.now();
    Object.keys(vus).forEach(k => { if (now - vus[k]._t > 6000) delete vus[k]; });
    const liste = Object.values(vus).map(({ _t, ...m }) => m), sig = JSON.stringify(liste);
    if (sig !== signature) { signature = sig; membres(liste); }
  };
  const ping = () => { vus[moi.id] = { ...moi, _t: Date.now() }; bc.postMessage({ t: "_ping", d: moi, de: moi.id }); publier(); };
  bc.onmessage = e => {
    const m = e.data;
    if (m.t === "_ping") { const nouveau = !vus[m.de]; vus[m.de] = { ...m.d, _t: Date.now() }; publier(); if (nouveau) ping(); }
    else if (m.t === "_bye") { delete vus[m.de]; publier(); }
    else message(m);
  };
  const minuteur = setInterval(ping, 2000);
  const bye = () => bc.postMessage({ t: "_bye", de: moi.id });
  addEventListener("pagehide", bye);
  setTimeout(ping, 0);
  return {
    en_ligne: false,
    envoyer(t, d) { bc.postMessage({ t, d, de: moi.id }); },
    maj(m) { Object.assign(moi, m); ping(); },
    fermer() { bye(); clearInterval(minuteur); removeEventListener("pagehide", bye); bc.close(); },
  };
}
window.RESEAU = { salon };
})();
