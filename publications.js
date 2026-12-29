// Publications et services : partagé par fil.html et services.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, limit, limitToLast, where,
  onSnapshot, serverTimestamp, updateDoc, deleteDoc, arrayUnion, arrayRemove,
  doc, setDoc, documentId }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const auth = getAuth(app);
const publications = collection(getFirestore(app), "publications");
const $ = id => document.getElementById(id);
// La page Services n'affiche que les services.
const seulementServices = document.body.dataset.page === "services";
// Sur un profil, on ne montre que les publications de ce membre.
const surProfil = document.body.dataset.page === "profil";
const surEnregistres = document.body.dataset.page === "enregistres";
const db = getFirestore(app);
// Un lien partagé ouvre une seule publication : fil.html?p=…
const seule = new URLSearchParams(location.search).get("p");
let enregistres = new Set();

const style = document.createElement("style");
style.textContent = `
  .post { position: relative; }
  .post .points { position: absolute; top: 4px; right: 6px; margin: 0; padding: 4px 10px; background: none;
    color: #6b7494; font-size: 24px; line-height: 1; }
  .post > small, .post > h3 { padding-right: 40px; }
  #voile-post { position: fixed; inset: 0; background: #0006; display: flex; align-items: flex-end; z-index: 9; }
  #menu-post { width: 100%; max-height: 80vh; overflow: auto; background: white; border-radius: 22px 22px 0 0;
    padding: 10px 10px 18px; }
  #menu-post button { display: flex; gap: 14px; width: 100%; margin: 0; padding: 14px 12px; background: none;
    color: #06103a; text-align: left; font-size: 16px; }
  #menu-post button.rouge { color: #d11a2a; }`;
document.head.append(style);

const simple = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function filtrer() {
  if (!$("recherche")) return;
  const mots = simple($("recherche").value).split(/\s+/).filter(Boolean);
  for (const c of $("fil").children)
    c.hidden = !mots.every(m => c.dataset.recherche.includes(m));
}
if ($("recherche")) $("recherche").oninput = filtrer;

let photoPrete = "";

const nomDe = user => user.displayName || user.email.split("@")[0].slice(0, 30);
const el = (balise, classe, texte) => {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};

const ADMINS = ["y2gephwmR9eVMhOZr0x9ehMDrPA3", "8GzY5r9dVwMbvHUMPVhkjPmOrPH2"];
function boutonSupprimer(ref, question) {
  const b = document.createElement("button");
  b.textContent = "🗑️";
  b.title = "Supprimer (admin)";
  b.style.cssText = "background:none;padding:0 0 0 10px;margin:0;width:auto;display:inline";
  b.onclick = async () => {
    if (!confirm(question)) return;
    try { await deleteDoc(ref); }
    catch (e) { alert("Erreur : " + e.code); }
  };
  return b;
}

// Les cartes sont gardées : un « J'aime » ne ferme pas les commentaires.
const cartes = new Map();
function creerCarte(ref) {
  const carte = el("div", "post");
  const badge = el("small"), titre = el("h3"), entete = el("small"), texte = el("div"), actions = el("div", "actions");
  const jaime = el("button"), commenter = el("button", "", "💬 Commenter");
  const zone = el("div", "zone"), liste = el("div"), saisie = el("div", "saisie");
  const champ = el("input"), envoyer = el("button", "leger", "OK");
  champ.maxLength = 300;
  champ.placeholder = "Ton commentaire";
  zone.hidden = true;
  saisie.append(champ, envoyer);
  zone.append(liste, saisie);
  const supprimer = el("button", "", "🗑️");
  supprimer.title = "Supprimer";
  supprimer.hidden = true;
  supprimer.onclick = async () => {
    if (!confirm("Supprimer cette publication ?")) return;
    try { await deleteDoc(ref); }
    catch (e) { alert("Erreur : " + e.code); }
  };
  const contacter = el("button", "", "✉️ Contacter");
  contacter.hidden = true;
  const modifier = el("button", "", "✏️");
  modifier.title = "Modifier";
  modifier.hidden = true;
  actions.append(jaime, commenter, contacter);

  // Formulaire de modification, caché jusqu'au clic sur ✏️.
  const edition = el("div", "zone"), eTitre = el("input"), eVille = el("input");
  const eTexte = el("textarea"), valider = el("button", "leger", "Enregistrer");
  const annuler = el("button", "leger", "Annuler");
  eTitre.maxLength = 60;
  eTitre.placeholder = "Service";
  eVille.maxLength = 40;
  eVille.placeholder = "Ville";
  eTexte.rows = 3;
  for (const champ of [eTitre, eVille, eTexte]) champ.style.marginBottom = "6px";
  valider.style.marginRight = "8px";
  edition.hidden = true;
  edition.append(eTitre, eVille, eTexte, valider, annuler);
  const image = el("img", "photo-post");
  image.alt = "Photo de la publication";
  image.hidden = true;
  const points = el("button", "points", "⋯");
  points.type = "button";
  points.setAttribute("aria-label", "Options de la publication");
  carte.append(points, badge, titre, entete, texte, image, edition, actions, zone);

  const c = { carte, badge, titre, entete, texte, image, jaime, contacter, modifier, supprimer,
    data: null, arret: null, saisie, commenter };
  points.onclick = () => ouvrirMenu(ref, c);
  const fermer = () => { edition.hidden = true; texte.hidden = false; };
  annuler.onclick = fermer;
  modifier.onclick = () => {
    if (!edition.hidden) return fermer();
    const service = c.data.type === "service";
    eTitre.hidden = eVille.hidden = !service;
    eTitre.value = c.data.titre || "";
    eVille.value = c.data.ville || "";
    eTexte.value = c.data.texte;
    eTexte.maxLength = service ? 400 : 500;
    edition.hidden = false;
    texte.hidden = true;
  };
  valider.onclick = async () => {
    const champs = { texte: eTexte.value.trim(), modifie: serverTimestamp() };
    if (c.data.type === "service") {
      champs.titre = eTitre.value.trim();
      champs.ville = eVille.value.trim();
      if (!champs.titre) return;
    }
    if (!champs.texte && !c.data.media) return;
    try {
      await updateDoc(ref, champs);
      fermer();
    } catch (e) { alert("Erreur : " + e.code); }
  };
  const commentaires = collection(ref, "commentaires");
  commenter.onclick = () => {
    zone.hidden = !zone.hidden;
    if (c.arret) return;
    c.arret = onSnapshot(query(commentaires, orderBy("date"), limitToLast(50)), docs => {
      liste.replaceChildren(...docs.docs.map(d => {
        const m = d.data();
        const com = el("div", "com", m.nom + " : " + m.texte);
        if (ADMINS.includes(auth.currentUser.uid))
          com.append(boutonSupprimer(d.ref, "Supprimer ce commentaire ?"));
        return com;
      }));
    }, e => alert("Erreur : " + e.code));
  };
  envoyer.onclick = async () => {
    const t = champ.value.trim();
    const user = auth.currentUser;
    if (!t || !user) return;
    champ.value = "";
    try {
      await addDoc(commentaires, { uid: user.uid, nom: nomDe(user),
        texte: t, date: serverTimestamp() });
      prevenir(c.data.uid, "commentaire", ref.id);
    } catch (e) { champ.value = t; alert("Erreur : " + e.code); }
  };
  return c;
}

function cacheLocal(user, id) {
  const cle = "masques_" + user.uid;
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(cle)) || []; } catch (e) {}
  if (id) {
    liste.push(id);
    try { localStorage.setItem(cle, JSON.stringify(liste.slice(-200))); } catch (e) {}
  }
  return new Set(liste);
}

function ouvrirMenu(ref, c) {
  const user = auth.currentUser;
  const p = c.data;
  const mienne = p.uid === user.uid;
  const id = ref.id;
  const adresse = new URL("fil.html?p=" + encodeURIComponent(id), location.href).href;
  const voile = el("div"), menu = el("div");
  voile.id = "voile-post";
  menu.id = "menu-post";
  voile.append(menu);
  voile.onclick = ev => { if (ev.target === voile) voile.remove(); };
  function choix(icone, texte, action, rouge) {
    const b = el("button", rouge ? "rouge" : "");
    b.type = "button";
    b.append(el("span", "", icone), el("span", "", texte));
    b.onclick = async () => {
      voile.remove();
      try { await action(); }
      catch (e) { if (e.name !== "AbortError") alert("Erreur : " + (e.code || e.message)); }
    };
    menu.append(b);
  }
  async function copier() {
    try {
      await navigator.clipboard.writeText(adresse);
      alert("Lien copié ✅");
    } catch (e) { prompt("Copie ce lien :", adresse); }
  }
  const garde = enregistres.has(id);
  choix("🔖", garde ? "Retirer des enregistrements" : "Enregistrer la publication", async () => {
    await setDoc(doc(db, "enregistres", user.uid),
      { ids: garde ? arrayRemove(id) : arrayUnion(id) }, { merge: true });
    alert(garde ? "Retirée des enregistrements." : "Enregistrée ✅ Retrouve-la dans ton Profil.");
  });
  choix("↗️", "Partager", () => navigator.share
    ? navigator.share({ title: "AmizBook", text: (p.texte || "").slice(0, 100), url: adresse })
    : copier());
  choix("🔗", "Copier le lien", copier);
  if (mienne) {
    choix("✏️", "Modifier la publication", () => c.modifier.onclick());
    choix("💬", p.sansCommentaires ? "Activer les commentaires" : "Désactiver les commentaires",
      () => updateDoc(ref, { sansCommentaires: !p.sansCommentaires }));
  } else {
    choix("🙈", "Masquer la publication", () => {
      cacheLocal(user, id);
      c.carte.style.display = "none";
    });
  }
  if (mienne || ADMINS.includes(user.uid))
    choix("🗑️", "Supprimer la publication", () => c.supprimer.onclick(), true);
  document.body.append(voile);
}

function vider() {
  cartes.forEach(c => c.arret && c.arret());
  cartes.clear();
  $("fil").replaceChildren();
}

let arrets = [], arretListe;
function afficherListe(user, demande) {
  const masques = cacheLocal(user);
  arretListe = onSnapshot(demande, liste => {
    const quand = d => d.data({ serverTimestamps: "estimate" }).date.toDate().getTime();
    [...liste.docs].sort((a, b) => quand(b) - quand(a)).forEach((d, i) => {
      const p = d.data({ serverTimestamps: "estimate" });
      let c = cartes.get(d.id);
      if (!c) { c = creerCarte(d.ref); cartes.set(d.id, c); }
      const lien = el("a", "", p.nom);
      lien.href = "profil.html?u=" + encodeURIComponent(p.uid);
      lien.style.cssText = "color:#06103a;font-weight:700;text-decoration:none";
      c.entete.replaceChildren(lien, " · " + p.date.toDate().toLocaleString("fr-FR"));
      c.texte.textContent = p.texte;
      c.image.hidden = !p.media;
      if (p.media && c.image.getAttribute("src") !== p.media) c.image.src = p.media;
      const service = p.type === "service";
      c.badge.hidden = !service || seulementServices;
      c.badge.textContent = "💼 Service proposé";
      c.titre.hidden = !service;
      c.titre.textContent = p.titre || "";
      if (service && p.ville) c.entete.append(" · 📍 " + p.ville);
      c.data = p;
      c.saisie.hidden = !!p.sansCommentaires;
      c.commenter.textContent = p.sansCommentaires ? "💬 Commentaires désactivés" : "💬 Commenter";
      c.carte.style.display = masques.has(d.id) && !seule ? "none" : "";
      if (p.modifie) c.entete.append(" · modifié");
      c.modifier.hidden = p.uid !== user.uid;
      c.contacter.hidden = !service || p.uid === user.uid;
      c.contacter.onclick = () => location.href = "prive.html?u=" + encodeURIComponent(p.uid);
      c.carte.dataset.recherche = simple([p.titre, p.ville, p.nom, p.texte].join(" "));
      c.supprimer.hidden = p.uid !== user.uid && !ADMINS.includes(user.uid);
      const fans = new Set(p.jaime || []);
      const aime = fans.has(user.uid);
      c.jaime.textContent = (aime ? "❤️ " : "🤍 ") + "J'aime · " + fans.size;
      c.jaime.onclick = async () => {
        try {
          await updateDoc(d.ref, {
            jaime: aime ? arrayRemove(user.uid) : arrayUnion(user.uid) });
          if (!aime) prevenir(p.uid, "jaime", d.id);
        } catch (e) { alert("Erreur : " + e.code); }
      };
      if ($("fil").children[i] !== c.carte)
        $("fil").insertBefore(c.carte, $("fil").children[i] || null);
    });
    const ids = new Set(liste.docs.map(d => d.id));
    cartes.forEach((c, id) => {
      if (ids.has(id)) return;
      if (c.arret) c.arret();
      c.carte.remove();
      cartes.delete(id);
    });
    filtrer();
    if ($("aucune")) $("aucune").hidden = liste.docs.length > 0;
  }, e => alert("Erreur : " + e.code));
}

onAuthStateChanged(auth, user => {
  arrets.forEach(a => a());
  arrets = [];
  if (arretListe) arretListe();
  vider();
  if (!user) { location.href = "Connexion.html"; return; }
  let premiere = true, derniersIds = "";
  arrets.push(onSnapshot(doc(db, "enregistres", user.uid), fiche => {
    const ids = fiche.data()?.ids || [];
    enregistres = new Set(ids);
    if (!surEnregistres) return;
    // Page « Enregistrées » : les 30 dernières publications gardées.
    const choisis = ids.slice(-30);
    if (!premiere && choisis.join() === derniersIds) return;
    premiere = false;
    derniersIds = choisis.join();
    if (arretListe) arretListe();
    vider();
    $("aucune").hidden = choisis.length > 0;
    if (choisis.length) afficherListe(user, query(publications, where(documentId(), "in", choisis)));
  }, e => alert("Erreur : " + e.code)));
  if (surEnregistres) return;
  const membre = new URLSearchParams(location.search).get("u") || user.uid;
  afficherListe(user, seule && !surProfil
    ? query(publications, where(documentId(), "==", seule))
    : surProfil
    ? query(publications, where("uid", "==", membre), limit(30))
    : seulementServices
    ? query(publications, where("type", "==", "service"), limit(100))
    : query(publications, orderBy("date", "desc"), limit(30)));
});

// Depuis un lien partagé, un bouton ramène à tout le fil.
if (seule && !surProfil && $("publier")) {
  const retour = el("a", "", "← Voir tout le fil");
  retour.href = "fil.html";
  retour.style.cssText = "display:block;margin-top:12px;font-weight:700;color:#0047d6";
  $("fil").before(retour);
}

async function publier(champs) {
  const user = auth.currentUser;
  if (!user) return false;
  try {
    await addDoc(publications, { uid: user.uid, nom: nomDe(user),
      ...champs, date: serverTimestamp() });
    return true;
  } catch (e) { alert("Erreur : " + e.code); return false; }
}

function montrerApercu() {
  $("apercu").hidden = $("retirer").hidden = !photoPrete;
  if (photoPrete) $("apercu").src = photoPrete;
}

// La photo est réduite avant l'envoi pour rester dans la formule gratuite.
async function reduire(fichier) {
  const image = await createImageBitmap(fichier);
  for (const [cote, qualite] of [[1000, .75], [800, .65], [600, .55]]) {
    const echelle = Math.min(1, cote / Math.max(image.width, image.height));
    const toile = document.createElement("canvas");
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
    const donnees = toile.toDataURL("image/jpeg", qualite);
    if (donnees.length <= 400000) return donnees;
  }
  throw new Error("trop grande");
}

if ($("publier")) {
  $("choisir").onchange = async () => {
    const fichier = $("choisir").files[0];
    $("choisir").value = "";
    if (!fichier) return;
    try {
      photoPrete = await reduire(fichier);
      montrerApercu();
    } catch (e) { alert("Impossible de lire cette photo. Essaie une autre."); }
  };
  $("retirer").onclick = () => { photoPrete = ""; montrerApercu(); };
  $("publier").onclick = async () => {
    const texte = $("texte").value.trim();
    if (!texte && !photoPrete) return;
    $("publier").disabled = true;
    if (await publier(photoPrete ? { texte, media: photoPrete } : { texte })) {
      $("texte").value = "";
      photoPrete = "";
      montrerApercu();
    }
    $("publier").disabled = false;
  };
}

// Le profil a son propre formulaire : on n'y touche pas.
if ($("form") && !surProfil) $("form").onsubmit = async ev => {
  ev.preventDefault();
  const titre = $("titre").value.trim();
  const texte = $("description").value.trim();
  const ville = $("ville").value.trim();
  if (titre && texte && await publier({ type: "service", titre, texte, ville }))
    $("form").reset();
};
