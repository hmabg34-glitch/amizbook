// Compteurs rouges sur les onglets : 1 à 15, puis « +15 ».
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, serverTimestamp, query, where, orderBy, limit, onSnapshot, Timestamp, getDoc }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAPLaEU-_h2nzlROt-hM_ucey64jDR2-HY",
  authDomain: "zunexa-3b816.firebaseapp.com",
  projectId: "zunexa-3b816",
  storageBucket: "zunexa-3b816.firebasestorage.app",
  messagingSenderId: "899170188584",
  appId: "1:899170188584:web:cf7050457773a716d6e41d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const page = location.pathname.split("/").pop() || "index.html";
const memoire = {};
const lire = cle => {
  try { return Number(localStorage.getItem(cle) || memoire[cle] || 0); }
  catch (e) { return memoire[cle] || 0; }
};
const garder = (cle, v) => {
  memoire[cle] = v;
  try { localStorage.setItem(cle, v); } catch (e) {}
};
function afficher(onglet, n) {
  const a = document.querySelector('nav a[href="' + onglet + '"]');
  if (!a) return;
  if (n > 0) a.dataset.n = n > 15 ? "+15" : n;
  else delete a.dataset.n;
}
// La cloche des notifications s'ajoute au menu de toutes les pages.
const menu = document.querySelector("nav");
if (menu && !menu.querySelector('a[href="notifications.html"]')) {
  const cloche = document.createElement("a");
  cloche.href = "notifications.html";
  const nom = document.createElement("span");
  nom.textContent = "Notifications";
  cloche.append(nom);
  menu.querySelector('a[href="profil.html"]').before(cloche);
}
const style = document.createElement("style");
style.textContent = 'nav a[href="notifications.html"] { --icone: url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2024%2024%27%3E%3Cpath%20d%3D%27M12%202a7%207%200%200%200-7%207v4.5L3%2017v1.500h18V17l-2-3.500V9a7%207%200%200%200-7-7zm-2.500%2018a2.500%202.500%200%200%200%205%200z%27/%3E%3C/svg%3E"); } body:has(nav a.actif[href="notifications.html"]) { --dessin: url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2024%2024%27%3E%3Cpath%20d%3D%27M12%202a7%207%200%200%200-7%207v4.5L3%2017v1.500h18V17l-2-3.500V9a7%207%200%200%200-7-7zm-2.500%2018a2.500%202.500%200%200%200%205%200z%27/%3E%3C/svg%3E"); }';
document.head.append(style);

const millis = d => d.data({ serverTimestamps: "estimate" }).date.toMillis();
const depuis = (ref, t) => query(ref, where("date", ">", Timestamp.fromMillis(t)),
  orderBy("date", "desc"), limit(50));
const erreur = e => console.error(e);

// Un compte créé avec un numéro a un identifiant interne « numéro@tel.example.com ».
const estNumero = email => email.endsWith("@tel.example.com");
const lisible = email => estNumero(email) ? "+" + email.split("@")[0] : email;

// Comptes enregistrés sur ce téléphone (jamais les mots de passe).
const comptes = () => {
  try { return JSON.parse(localStorage.getItem("comptes")) || []; }
  catch (e) { return []; }
};
const garderComptes = liste => {
  try { localStorage.setItem("comptes", JSON.stringify(liste)); } catch (e) {}
};
function retenir(compte) {
  const liste = comptes();
  const i = liste.findIndex(c => c.email === compte.email);
  if (i < 0) return;
  liste[i] = { ...liste[i], ...compte };
  garderComptes(liste);
}

let arrets = [];
onAuthStateChanged(getAuth(app), user => {
  arrets.forEach(a => a());
  arrets = [];
  if (!user) return;
  const moi = user.uid;
  retenir({ email: user.email });
  getDoc(doc(db, "profils", moi)).then(f => {
    const p = f.data();
    retenir({ email: user.email, nom: p?.nom || user.displayName || "", photo: p?.photo || "" });
  }).catch(erreur);

  // « En ligne » : un signe de vie par minute tant que l'application est à l'écran.
  const signaler = () => {
    if (!document.hidden)
      setDoc(doc(db, "presence", moi), { vu: serverTimestamp() }).catch(erreur);
  };
  signaler();
  const rythme = setInterval(signaler, 60000);
  document.addEventListener("visibilitychange", signaler);
  arrets.push(() => { clearInterval(rythme); document.removeEventListener("visibilitychange", signaler); });

  // Discussion : messages privés. Ami(e)s : invitations reçues.
  let demandes = 0;
  const conversations = new Map();
  function total() {
    afficher("index.html", [...conversations.values()].reduce((s, c) => s + c.n, 0));
    afficher("membres.html", demandes);
  }

  // Fil et Services : ce qui est arrivé depuis la dernière visite.
  function suivre(nom, onglets) {
    for (const o of onglets) {
      if (!lire("vu_" + moi + "_" + o.page)) garder("vu_" + moi + "_" + o.page, Date.now());
    }
    const debut = Math.min(...onglets.map(o => lire("vu_" + moi + "_" + o.page)));
    arrets.push(onSnapshot(depuis(collection(db, nom), debut), liste => {
      for (const o of onglets) {
        const cle = "vu_" + moi + "_" + o.page;
        const docs = liste.docs.filter(d => o.garde(d.data()));
        if (page === o.page && !document.hidden)
          garder(cle, Math.max(Date.now(), ...docs.map(millis)));
        const vu = lire(cle);
        const n = docs.filter(d => d.data().uid !== moi && millis(d) > vu).length;
        afficher(o.page, n);
      }
    }, erreur));
  }
  const cle = "vu_" + moi + "_notifs";
  const avis = collection(db, "notifications", moi, "items");
  arrets.push(onSnapshot(query(avis, orderBy("date", "desc"), limit(20)), l => {
    if (page === "notifications.html" && !document.hidden)
      garder(cle, Math.max(Date.now(), ...l.docs.map(millis)));
    afficher("notifications.html", l.docs.filter(d => millis(d) > lire(cle)).length);
  }, erreur));

  suivre("publications", [
    { page: "fil.html", garde: () => true },
    { page: "services.html", garde: m => m.type === "service" }]);

  arrets.push(onSnapshot(query(collection(db, "amis"), where("membres", "array-contains", moi)), l => {
    demandes = l.docs.filter(d => d.data().statut === "attente" && d.data().de !== moi).length;
    total();
  }, erreur));

  let dernieres = [];
  function compterPrives() {
    for (const d of dernieres) {
      const c = d.data({ serverTimestamps: "estimate" });
      const autre = c.membres.find(m => m !== moi);
      const vu = lire("vu_" + moi + "_" + autre);
      let suivi = conversations.get(d.id);
      if (suivi && suivi.vu === vu) continue;
      if (suivi) suivi.arret();
      suivi = { vu, n: 0, arret: () => {} };
      conversations.set(d.id, suivi);
      if (c.date.toMillis() > vu)
        suivi.arret = onSnapshot(depuis(collection(doc(db, "conversations", d.id), "messages"), vu), l => {
          suivi.n = l.docs.filter(m => m.data().uid !== moi).length;
          total();
        }, erreur);
    }
    total();
  }
  arrets.push(onSnapshot(query(collection(db, "conversations"), where("membres", "array-contains", moi)),
    l => { dernieres = l.docs; compterPrives(); }, erreur));
  arrets.push(() => conversations.forEach(c => c.arret()));
  addEventListener("vu", compterPrives);
  addEventListener("pageshow", compterPrives);
});

// Menu ☰ : il s'ouvre depuis le côté droit.
const logo = document.querySelector("header > strong");
if (logo) {
  const css = document.createElement("style");
  css.textContent = `
    .ouvrir-menu { margin: 0 0 0 auto; padding: 6px 12px; background: #e6edfc; color: #06103a; font-size: 22px;
      line-height: 1.2; border-radius: 14px; }
    #fond-menu { position: fixed; inset: 0; z-index: 30; background: #0007; }
    #tiroir { position: absolute; top: 0; right: 0; bottom: 0; width: min(88%, 360px); overflow-y: auto;
      background: #eef2fb; color: #06103a; padding: 14px 14px 30px; text-align: left;
      border-radius: 24px 0 0 24px; animation: glisse .22s ease-out; }
    @keyframes glisse { from { transform: translateX(100%); } }
    #tiroir .haut-menu { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    #tiroir h2 { margin: 0; font-size: 25px; }
    #tiroir button { margin: 0; font: inherit; }
    #tiroir .fermer { background: none; color: #06103a; font-size: 22px; padding: 4px 8px; }
    #tiroir .ligne, #tiroir .tuile { display: flex; width: 100%; background: white; color: #06103a;
      text-decoration: none; text-align: left; font-weight: 600; border-radius: 18px; box-shadow: 0 1px 4px #0001; }
    #tiroir .ligne { align-items: center; gap: 12px; padding: 13px 14px; margin-bottom: 8px; }
    #tiroir .tuiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
    #tiroir .tuile { flex-direction: column; gap: 6px; padding: 13px 14px; }
    #tiroir .tuile b { font-size: 25px; }
    #tiroir .portrait-menu { width: 46px; height: 46px; flex: none; border-radius: 15px; overflow: hidden;
      display: flex; align-items: center; justify-content: center; background: #0a66ff; color: white; font-size: 20px; }
    #tiroir .portrait-menu img { width: 100%; height: 100%; object-fit: cover; }
    #tiroir small { display: block; font-weight: 400; color: #6b7494; }
    #tiroir summary { padding: 14px 4px; font-weight: 700; border-top: 1px solid #cfd8ef; cursor: pointer; }
    #tiroir .compte { display: flex; gap: 6px; align-items: center; margin-bottom: 8px; }
    #tiroir .compte .ligne { flex: 1; min-width: 0; margin: 0; overflow-wrap: anywhere; }
    #tiroir .oter { background: none; color: #6b7494; padding: 8px; }
    #tiroir .quitter { color: #d11a2a; margin-top: 6px; }`;
  document.head.append(css);

  const auth = getAuth(app);
  const creer = (balise, classe, texte) => {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte) e.textContent = texte;
    return e;
  };
  let fond = null;
  const retirer = () => { if (fond) fond.remove(); fond = null; };
  // La touche « retour » du téléphone ferme aussi le menu.
  const fermer = () => { retirer(); if (history.state?.menu) history.back(); };
  addEventListener("popstate", retirer);
  addEventListener("pagehide", retirer);

  function lien(classe, icone, texte, adresse) {
    const a = creer("a", classe);
    a.href = adresse;
    a.append(creer(classe === "tuile" ? "b" : "span", "", icone), creer("span", "", texte));
    return a;
  }
  function action(icone, texte, faire, classe = "") {
    const b = creer("button", "ligne " + classe);
    b.type = "button";
    b.append(creer("span", "", icone), creer("span", "", texte));
    b.onclick = async () => {
      try { await faire(); }
      catch (e) { if (e.name !== "AbortError") alert("Erreur : " + (e.code || e.message)); }
    };
    return b;
  }
  function section(titre, ...contenu) {
    const d = creer("details");
    d.append(creer("summary", "", titre), ...contenu);
    return d;
  }

  async function inviter() {
    const adresse = new URL("Connexion.html", location.href).href;
    const texte = "Rejoins-moi sur AmizBook 🎉";
    if (navigator.share) return navigator.share({ title: "AmizBook", text: texte, url: adresse });
    try {
      await navigator.clipboard.writeText(texte + " " + adresse);
      alert("Invitation copiée ✅ Colle-la dans un message.");
    } catch (e) { prompt("Copie ce lien :", adresse); }
  }

  // La page de connexion reçoit l'adresse choisie ; le mot de passe reste demandé.
  async function aller(email) {
    try { sessionStorage.setItem("compte_choisi", email); } catch (e) {}
    await signOut(auth);
    location.href = "Connexion.html";
  }
  function listeComptes(user) {
    const boite = creer("div");
    boite.hidden = true;
    const remplir = () => {
      const autres = comptes().filter(c => c.email !== user.email);
      boite.replaceChildren();
      if (!autres.length)
        boite.append(creer("small", "", "Aucun autre compte enregistré sur ce téléphone."));
      for (const c of autres) {
        const rond = creer("div", "portrait-menu", Array.from(c.nom || lisible(c.email))[0].toUpperCase());
        if (c.photo) {
          const img = creer("img");
          img.src = c.photo;
          img.alt = "";
          rond.replaceChildren(img);
        }
        const nom = creer("div", "", c.nom || lisible(c.email).split("@")[0]);
        nom.append(creer("small", "", lisible(c.email)));
        const choisir = creer("button", "ligne");
        choisir.type = "button";
        choisir.append(rond, nom);
        choisir.onclick = () => aller(c.email).catch(e => alert("Erreur : " + e.code));
        const oter = creer("button", "oter", "✕");
        oter.type = "button";
        oter.setAttribute("aria-label", "Retirer ce compte de la liste");
        oter.onclick = () => {
          if (!confirm("Retirer " + lisible(c.email) + " de la liste ? Le compte n'est pas supprimé.")) return;
          garderComptes(comptes().filter(x => x.email !== c.email));
          remplir();
        };
        const ligne = creer("div", "compte");
        ligne.append(choisir, oter);
        boite.append(ligne);
      }
      boite.append(action("➕", "Utiliser un autre compte", () => aller("")));
    };
    remplir();
    return boite;
  }

  function ouvrir() {
    const user = auth.currentUser;
    if (!user || fond) return;
    fond = creer("div");
    fond.id = "fond-menu";
    const tiroir = creer("div");
    tiroir.id = "tiroir";
    fond.append(tiroir);
    fond.onclick = ev => { if (ev.target === fond) fermer(); };

    const haut = creer("div", "haut-menu");
    const croix = creer("button", "fermer", "✕");
    croix.type = "button";
    croix.onclick = fermer;
    haut.append(creer("h2", "", "Menu"), croix);

    const profil = creer("a", "ligne");
    profil.href = "profil.html";
    const rond = creer("div", "portrait-menu", "👤");
    const nom = creer("div", "", user.displayName || "Mon profil");
    const sous = creer("small", "", "Voir ton profil");
    nom.append(sous);
    profil.append(rond, nom);
    getDoc(doc(db, "profils", user.uid)).then(f => {
      const p = f.data();
      if (!p) return;
      nom.replaceChildren(p.nom || "Mon profil", sous);
      if (p.photo) {
        const img = creer("img");
        img.src = p.photo;
        img.alt = "";
        rond.replaceChildren(img);
      } else rond.textContent = Array.from(p.nom || "?")[0].toUpperCase();
    }).catch(erreur);

    const tuiles = creer("div", "tuiles");
    tuiles.append(
      lien("tuile", "💬", "Messages", "index.html"),
      lien("tuile", "👥", "Ami(e)s", "membres.html"),
      lien("tuile", "⭐", "Followers", "followers.html"),
      lien("tuile", "🔖", "Enregistrements", "enregistres.html"),
      lien("tuile", "💼", "Services", "services.html"),
      lien("tuile", "🔔", "Notifications", "notifications.html"));

    const sortir = question => { if (confirm(question)) return signOut(auth); };
    const autres = listeComptes(user);
    tiroir.append(haut, profil,
      action("🔁", "Changer de compte", () => { autres.hidden = !autres.hidden; }),
      autres,
      action("❤️", "Inviter des ami(e)s", inviter),
      tuiles,
      section("⚙️ Paramètres et confidentialité",
        lien("ligne", "✏️", "Modifier mon profil", "profil.html"),
        action("🔑", "Changer mon mot de passe", async () => {
          if (estNumero(user.email))
            return alert("Avec un numéro, le changement de mot de passe n'est pas encore disponible.");
          if (!confirm("Recevoir un e-mail à " + user.email + " pour changer le mot de passe ?")) return;
          await sendPasswordResetEmail(auth, user.email);
          alert("E-mail envoyé ✅ Regarde aussi dans les spams.");
        })),
      section("❓ Aide et assistance",
        lien("ligne", "📜", "Règles de la communauté", "regles.html")),
      action("🚪", "Déconnexion", () => sortir("Voulez-vous vraiment vous déconnecter ?"), "quitter"));
    document.body.append(fond);
    history.pushState({ menu: true }, "");
  }

  const bouton = creer("button", "ouvrir-menu", "☰");
  bouton.type = "button";
  bouton.setAttribute("aria-label", "Ouvrir le menu");
  bouton.onclick = ouvrir;
  logo.after(bouton);
}
