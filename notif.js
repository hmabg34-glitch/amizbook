// Compteurs rouges sur les onglets : 1 à 15, puis « +15 ».
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, serverTimestamp, query, where, orderBy, limit, onSnapshot, Timestamp }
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

let arrets = [];
onAuthStateChanged(getAuth(app), user => {
  arrets.forEach(a => a());
  arrets = [];
  if (!user) return;
  const moi = user.uid;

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
