// Comptes Plongée : connexion Supabase, puis chargement du jeu avec la progression de l'élève.
// Sans config (config.js vide) ou sans la librairie, le jeu démarre en mode local, comme avant.
(() => {
"use strict";
const app = document.getElementById("app");
const cfg = window.PLONGEE_CONFIG || {};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lancerJeu = () => { const s = document.createElement("script"); s.src = "app.js?v=21"; document.body.append(s); };

if (!cfg.url || !cfg.anon || !window.supabase) { window.COMPTE = null; return lancerJeu(); }

// lien « mot de passe oublié » : on le repère avant que Supabase ne nettoie l'adresse
const retourRecup = /type=recovery/.test(location.hash) || new URLSearchParams(location.search).get("type") === "recovery";
const sb = window.supabase.createClient(cfg.url, cfg.anon);
let mode = "connexion", msg = "", attente = false, voirMdp = false, valeurs = { email: "", mdp: "", pseudo: "" };

const ERREURS = {
  "Invalid login credentials": "E-mail ou mot de passe incorrect.",
  "Email not confirmed": "Ouvre d'abord le mail de confirmation, puis reviens te connecter.",
  "User already registered": "Ce mail a déjà un compte : connecte-toi.",
  "Password should be at least 6 characters.": "Le mot de passe doit faire au moins 6 caractères.",
  "email rate limit exceeded": "Trop de mails envoyés en ce moment : réessaie dans une heure.",
  "New password should be different from the old password.": "Choisis un mot de passe différent de l'ancien.",
};
const traduire = e => ERREURS[e?.message] || (e?.message?.startsWith("For security purposes") ? "Attends une minute avant de redemander un lien." : null) || (e?.message?.includes("fetch") ? "Pas de connexion internet." : "Erreur : " + (e?.message || "inconnue"));

function vue() {
  if (mode === "oubli" || mode === "nouveau") return vueRecup();
  const creer = mode === "creer";
  const champ = (id, label, type, extra = "") => `<label class="champ"><span>${label}</span><input id="${id}" type="${type}" value="${esc(valeurs[id])}" ${extra}></label>`;
  app.innerHTML = `<main class="ecran-connexion"><section class="connexion enter">
    <div class="logo-cnx reveal">${window.ART ? ART.sub("corail", 180) : ""}</div>
    <h1>Plongée</h1><p class="muted">${creer ? "Crée ton compte pour garder ta progression sur tous tes appareils." : "Connecte-toi pour retrouver ta progression."}</p>
    <form id="cnx" novalidate>
      ${creer ? champ("pseudo", "Ton prénom ou pseudo", "text", 'maxlength="40" autocomplete="nickname"') : ""}
      ${champ("email", "E-mail", "email", 'autocomplete="email" inputmode="email"')}
      ${champ("mdp", "Mot de passe" + (creer ? " (6 caractères minimum)" : ""), voirMdp ? "text" : "password", `autocomplete="${creer ? "new-password" : "current-password"}"`)}
      <button type="button" class="btn lien press grow" data-c="voir">${voirMdp ? "Cacher le mot de passe" : "Afficher le mot de passe"}</button>
      ${msg ? `<div class="enter feedback ${msg.ok ? "good" : "bad"}">${esc(msg.t)}</div>` : ""}
      <button class="btn primary press grow" ${attente ? "disabled" : ""}>${attente ? "Un instant…" : creer ? "Créer mon compte" : "Me connecter"}</button>
      ${creer ? "" : `<button type="button" class="btn lien press grow" data-c="oubli">Mot de passe oublié ?</button>`}
    </form>
    <button class="btn press grow" data-c="mode">${creer ? "J'ai déjà un compte" : "Créer un compte"}</button>
  </section></main>`;
  (document.getElementById(creer ? "pseudo" : "email") || {}).focus?.();
}
// oubli : on envoie un lien par mail ; nouveau : l'élève revient par ce lien et choisit son mot de passe
function vueRecup() {
  const oubli = mode === "oubli";
  app.innerHTML = `<main class="ecran-connexion"><section class="connexion enter">
    <div class="logo-cnx reveal">${window.ART ? ART.sub("corail", 180) : ""}</div>
    <h1>${oubli ? "Mot de passe oublié" : "Nouveau mot de passe"}</h1>
    <p class="muted">${oubli ? "Écris l'adresse de ton compte : tu recevras un lien pour choisir un nouveau mot de passe." : "Choisis ton nouveau mot de passe, puis tu retrouves ta progression."}</p>
    <form id="cnx" novalidate>
      ${oubli ? `<label class="champ"><span>E-mail</span><input id="email" type="email" value="${esc(valeurs.email)}" autocomplete="email" inputmode="email"></label>`
        : `<label class="champ"><span>Nouveau mot de passe (6 caractères minimum)</span><input id="mdp" type="${voirMdp ? "text" : "password"}" value="${esc(valeurs.mdp)}" autocomplete="new-password"></label>
      <button type="button" class="btn lien press grow" data-c="voir">${voirMdp ? "Cacher le mot de passe" : "Afficher le mot de passe"}</button>`}
      ${msg ? `<div class="enter feedback ${msg.ok ? "good" : "bad"}">${esc(msg.t)}</div>` : ""}
      <button class="btn primary press grow" ${attente ? "disabled" : ""}>${attente ? "Un instant…" : oubli ? "Recevoir le lien" : "Enregistrer et jouer"}</button>
    </form>
    ${oubli ? `<button class="btn press grow" data-c="retour">Retour à la connexion</button>` : ""}
  </section></main>`;
  document.getElementById(oubli ? "email" : "mdp")?.focus();
}
async function envoyerRecup() {
  const email = valeurs.email.trim();
  if (!email.includes("@")) { msg = { t: "Écris ton adresse e-mail." }; return vue(); }
  attente = true; msg = ""; vue();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  attente = false;
  msg = error ? { t: traduire(error) } : { ok: true, t: "Si un compte existe avec cette adresse, un lien vient de partir. Regarde aussi dans les spams." };
  vue();
}
async function changerMdp() {
  if (valeurs.mdp.length < 6) { msg = { t: "Le mot de passe doit faire au moins 6 caractères." }; return vue(); }
  attente = true; msg = ""; vue();
  const { data, error } = await sb.auth.updateUser({ password: valeurs.mdp });
  attente = false;
  if (error) { msg = { t: traduire(error) }; return vue(); }
  history.replaceState(null, "", location.pathname);
  demarrer(data.user);
}
const lire = () => ["email", "mdp", "pseudo"].forEach(k => { const el = document.getElementById(k); if (el) valeurs[k] = el.value; });

app.addEventListener("click", ev => {
  const c = ev.target.closest("[data-c]")?.dataset.c; if (!c || window.COMPTE) return;
  lire();
  if (c === "voir") voirMdp = !voirMdp;
  if (c === "mode") { mode = mode === "creer" ? "connexion" : "creer"; msg = ""; }
  if (c === "oubli") { mode = "oubli"; msg = ""; }
  if (c === "retour") { mode = "connexion"; msg = ""; }
  vue();
});
app.addEventListener("submit", async ev => {
  if (ev.target.id !== "cnx") return;
  ev.preventDefault(); lire();
  if (mode === "oubli") return envoyerRecup();
  if (mode === "nouveau") return changerMdp();
  const email = valeurs.email.trim(), pseudo = valeurs.pseudo.trim();
  if (!email.includes("@")) { msg = { t: "Écris ton adresse e-mail." }; return vue(); }
  if (mode === "creer" && !pseudo) { msg = { t: "Écris un prénom ou un pseudo." }; return vue(); }
  attente = true; msg = ""; vue();
  const r = mode === "creer"
    ? await sb.auth.signUp({ email, password: valeurs.mdp, options: { data: { pseudo }, emailRedirectTo: location.origin + location.pathname } })
    : await sb.auth.signInWithPassword({ email, password: valeurs.mdp });
  attente = false;
  if (r.error) { msg = { t: traduire(r.error) }; return vue(); }
  if (!r.data.session) { mode = "connexion"; msg = { ok: true, t: "Compte créé. Ouvre le mail de confirmation, puis connecte-toi ici." }; return vue(); }
  demarrer(r.data.session.user);
});

// ---------- progression : copie locale par élève + ligne Supabase, la plus récente gagne ----------
async function demarrer(user) {
  const key = "plongee-ts3a-" + user.id;
  const local = JSON.parse(localStorage.getItem(key) || "null");
  const { data: ligne, error } = await sb.from("progression").select("data, pseudo").eq("user_id", user.id).maybeSingle();
  if (!error && ligne?.data && (!local || (ligne.data._maj || 0) > (local._maj || 0))) localStorage.setItem(key, JSON.stringify(ligne.data));
  const pseudo = ligne?.pseudo || user.user_metadata?.pseudo || user.email.split("@")[0];
  let minuteur = null, dernier = null;
  const envoyer = async () => {
    minuteur = null; if (!dernier) return;
    const { error } = await sb.from("progression").upsert({ user_id: user.id, pseudo, data: dernier, updated_at: new Date().toISOString() });
    if (error) console.warn("Synchro Plongée :", error.message); // la copie locale reste, on renverra à la prochaine sauvegarde
    else dernier = null;
  };
  window.COMPTE = {
    key, pseudo, id: user.id, sb, // sb : client Supabase, aussi utilisé pour les raids en temps réel
    pousser(S) { dernier = JSON.parse(JSON.stringify(S)); clearTimeout(minuteur); minuteur = setTimeout(envoyer, 1500); },
    async deconnexion() { await envoyer(); await sb.auth.signOut(); location.reload(); },
  };
  addEventListener("pagehide", envoyer);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") envoyer(); });
  lancerJeu();
}

sb.auth.onAuthStateChange(ev => { if (ev === "PASSWORD_RECOVERY" && !window.COMPTE) { mode = "nouveau"; msg = ""; vue(); } });
sb.auth.getSession().then(({ data }) => {
  if (data.session && retourRecup) { mode = "nouveau"; return vue(); }
  data.session ? demarrer(data.session.user) : vue();
});
})();
