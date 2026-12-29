// Demandes d'amis, sur les pages Membres et Profil.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, where,
  onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { prevenir } from "./notifier.js";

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
const el = (balise, texte, classe) => {
  const e = document.createElement(balise);
  if (texte) e.textContent = texte;
  if (classe) e.className = classe;
  return e;
};

onAuthStateChanged(getAuth(app), user => {
  if (!user) return;
  const moi = user.uid;
  const liens = new Map();   // autre membre -> { de, statut }

  async function agir(action) {
    try { await action(); }
    catch (e) { alert("Erreur : " + e.code); }
  }
  function bouton(texte, action, leger) {
    const b = el("button", texte, leger ? "leger" : "");
    b.type = "button";
    b.style.cssText = "margin:8px 6px 0 0;width:auto";
    b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); agir(action); };
    return b;
  }
  function boutons(autre) {
    const paire = [moi, autre].sort();
    const ref = doc(db, "amis", paire.join("_"));
    const lien = liens.get(autre);
    const zone = el("div", "", "zone-amis");
    if (!lien)
      zone.append(bouton("➕ Ajouter comme ami(e)", () =>
        setDoc(ref, { membres: paire, de: moi, statut: "attente", date: serverTimestamp() })
          .then(() => prevenir(autre, "demande"))));
    else if (lien.statut === "accepte")
      zone.append(el("span", "✅ Ami(e)s"), bouton("Retirer", async () => {
        if (confirm("Retirer cet(te) ami(e) ?")) await deleteDoc(ref);
      }, true));
    else if (lien.de === moi)
      zone.append(el("span", "⏳ Demande envoyée "), bouton("Annuler", () => deleteDoc(ref), true));
    else
      zone.append(bouton("Accepter", () => updateDoc(ref, { statut: "accepte" })
        .then(() => prevenir(autre, "accepte"))),
        bouton("Refuser", () => deleteDoc(ref), true));
    return zone;
  }

  const liste = document.getElementById("membres");
  const autreProfil = new URLSearchParams(location.search).get("u");
  let section;

  function dessiner() {
    if (liste) {
      // Un bouton sur chaque membre de la liste.
      for (const ligne of liste.querySelectorAll(".ligne")) {
        ligne.querySelector(".zone-amis")?.remove();
        const zone = boutons(new URL(ligne.href).searchParams.get("u"));
        zone.style.clear = "both";
        ligne.append(zone);
      }
    } else if (autreProfil && autreProfil !== moi) {
      const fiche = document.querySelector(".fiche");
      fiche.querySelector(".zone-amis")?.remove();
      (fiche.querySelector("[data-amis]") || fiche).prepend(boutons(autreProfil));
    }
  }

  async function demandesRecues() {
    if (!liste) return;
    if (!section) {
      section = el("div");
      document.querySelector("main").prepend(section);
    }
    const recues = [...liens].filter(([, l]) => l.statut === "attente" && l.de !== moi);
    const cartes = await Promise.all(recues.map(async ([autre]) => {
      const p = (await getDoc(doc(db, "profils", autre))).data();
      const carte = el("div", "", "carte");
      carte.style.marginBottom = "8px";
      const nom = el("a", p?.nom || "Membre");
      nom.href = "profil.html?u=" + encodeURIComponent(autre);
      carte.append(nom, boutons(autre));
      return carte;
    }));
    section.replaceChildren(...(cartes.length ? [el("h3", "🤝 Demandes d'amis"), ...cartes] : []));
  }

  // La liste des membres arrive après : on ajoute les boutons dès qu'elle change.
  if (liste) new MutationObserver(dessiner).observe(liste, { childList: true });

  onSnapshot(query(collection(db, "amis"), where("membres", "array-contains", moi)), l => {
    liens.clear();
    for (const d of l.docs) {
      const a = d.data();
      liens.set(a.membres.find(m => m !== moi), a);
    }
    dessiner();
    agir(demandesRecues);
  }, e => alert("Erreur : " + e.code));
});
