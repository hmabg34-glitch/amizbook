// Publications et services : partagé par fil.html et services.html.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, query, orderBy, limit, limitToLast, where,
  onSnapshot, serverTimestamp, updateDoc, deleteDoc, arrayUnion, arrayRemove }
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
const auth = getAuth(app);
const publications = collection(getFirestore(app), "publications");
const $ = id => document.getElementById(id);
// La page Services n'affiche que les services.
const seulementServices = document.body.dataset.page === "services";
// Sur un profil, on ne montre que les publications de ce membre.
const surProfil = document.body.dataset.page === "profil";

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
  actions.append(jaime, commenter, contacter, modifier, supprimer);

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
  carte.append(badge, titre, entete, texte, image, edition, actions, zone);

  const c = { carte, badge, titre, entete, texte, image, jaime, contacter, modifier, supprimer,
    data: null, arret: null };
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
    } catch (e) { champ.value = t; alert("Erreur : " + e.code); }
  };
  return c;
}

function vider() {
  cartes.forEach(c => c.arret && c.arret());
  cartes.clear();
  $("fil").replaceChildren();
}

let arret;
onAuthStateChanged(auth, user => {
  if (arret) arret();
  vider();
  if (!user) { location.href = "Connexion.html"; return; }
  const membre = new URLSearchParams(location.search).get("u") || user.uid;
  const demande = surProfil
    ? query(publications, where("uid", "==", membre), limit(30))
    : seulementServices
    ? query(publications, where("type", "==", "service"), limit(100))
    : query(publications, orderBy("date", "desc"), limit(30));
  arret = onSnapshot(demande, liste => {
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
});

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
