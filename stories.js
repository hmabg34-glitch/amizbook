// Stories : visibles pendant 24 h, sur le Fil et sur le profil de leur auteur.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, deleteDoc, query, where, orderBy, limit, onSnapshot,
  serverTimestamp, Timestamp, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
const db = getFirestore(app);
const stories = collection(db, "stories");
const ADMINS = ["y2gephwmR9eVMhOZr0x9ehMDrPA3", "8GzY5r9dVwMbvHUMPVhkjPmOrPH2"];
const JOUR = 86400000;
const surProfil = document.body.dataset.page === "profil";

const el = (balise, classe, texte) => {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  if (texte) e.textContent = texte;
  return e;
};
const millis = d => d.data({ serverTimestamps: "estimate" }).date.toMillis();
const depuis = t => {
  const min = Math.max(1, Math.floor((Date.now() - t) / 60000));
  return min < 60 ? min + " min" : Math.floor(min / 60) + " h";
};

const style = el("style");
style.textContent = `
  .stories { display: flex; gap: 9px; overflow-x: auto; margin: 0 -14px 12px; padding: 2px 14px 6px; }
  .story { position: relative; flex: none; width: 102px; height: 164px; margin: 0; padding: 0; overflow: hidden;
    border-radius: 18px; background: linear-gradient(160deg, #0a7bff, #06236e); color: white; }
  .story img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .story .apercu { position: absolute; inset: 34px 7px 40px; overflow: hidden; font-size: 13px; }
  .story .qui-story { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px 7px 8px; font-size: 13px;
    text-align: left; background: linear-gradient(transparent, #000b); overflow-wrap: anywhere; }
  .story .nombre { position: absolute; top: 8px; left: 8px; min-width: 26px; padding: 3px 7px; border-radius: 9px;
    background: white; color: #0047d6; font-size: 14px; }
  .story.creer { background: white; color: #06103a; box-shadow: 0 1px 4px #0002; }
  .story.creer b { display: block; font-size: 34px; color: #0a63e8; }
  #voile-story, #choix-story { position: fixed; inset: 0; z-index: 20; }
  #voile-story { background: #05070f; color: white; display: flex; flex-direction: column; }
  .barres { display: flex; gap: 4px; padding: 10px 10px 4px; }
  .barres i { flex: 1; height: 3px; border-radius: 2px; background: #fff4; overflow: hidden; }
  .barres i.vue { background: white; }
  .barres i.encours::after { content: ""; display: block; height: 100%; background: white;
    animation: avance 6s linear forwards; }
  @keyframes avance { from { width: 0; } to { width: 100%; } }
  .entete-story { display: flex; align-items: center; gap: 10px; padding: 6px 12px; }
  .entete-story a { flex: 1; color: white; font-weight: 700; text-decoration: none; }
  .entete-story small { font-weight: 400; opacity: .75; margin-left: 8px; }
  .entete-story button { margin: 0; background: none; padding: 6px 10px; font-size: 20px; }
  .contenu-story { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 8px; text-align: center; }
  .contenu-story img { max-width: 100%; max-height: 100%; min-height: 0; border-radius: 14px; }
  .contenu-story p { font-size: 20px; white-space: pre-wrap; overflow-wrap: anywhere; margin: 12px; }
  #choix-story { background: #0007; display: flex; align-items: flex-end; }
  #choix-story div { width: 100%; background: white; border-radius: 22px 22px 0 0; padding: 14px; }
  #choix-story label, #choix-story button { display: block; width: 100%; margin: 0 0 8px; padding: 14px;
    border-radius: 16px; background: #e6edfc; color: #06103a; font-weight: 600; text-align: center; }
  .pied-story { display: flex; justify-content: center; gap: 14px; padding: 10px 14px 18px; }
  .pied-story button { margin: 0; background: #fff2; color: white; border-radius: 24px; padding: 11px 22px; }
  .pied-story button.reaction { font-size: 26px; }
  .pied-story button.choisie { background: white; }
  .liste-vues { position: absolute; left: 0; right: 0; bottom: 0; max-height: 60%; overflow: auto;
    background: white; color: #06103a; border-radius: 22px 22px 0 0; padding: 14px 16px 24px; }
  .tete-vues { display: flex; justify-content: space-between; align-items: center; padding: 0 0 8px; }
  .tete-vues button { margin: 0; background: none; color: #06103a; padding: 4px 8px; }
  .vue-par { display: flex; align-items: center; gap: 12px; padding: 7px 0; color: inherit; text-decoration: none; }
  .vue-par .portrait-vue { width: 42px; height: 42px; flex: none; border-radius: 14px; overflow: hidden;
    display: flex; align-items: center; justify-content: center; background: #0a66ff; color: white; font-weight: 700; }
  .vue-par .portrait-vue img { width: 100%; height: 100%; object-fit: cover; }
  .vue-par span { flex: 1; font-weight: 600; }`;
document.head.append(style);

const bande = el("div", "stories");
if (surProfil) document.querySelector(".onglets").before(bande);
else document.querySelector("main").prepend(bande);

async function reduire(fichier) {
  const image = await createImageBitmap(fichier);
  for (const [cote, qualite] of [[1200, .7], [900, .65], [700, .55]]) {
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

async function publier(media, texte) {
  const user = auth.currentUser;
  try {
    await addDoc(stories, { uid: user.uid, nom: user.displayName || user.email.split("@")[0].slice(0, 30),
      texte, media, date: serverTimestamp() });
  } catch (e) { alert("Erreur : " + e.code); }
}

function creer() {
  const voile = el("div"), boite = el("div");
  voile.id = "choix-story";
  voile.onclick = ev => { if (ev.target === voile) voile.remove(); };
  const photo = el("label", "", "📷 Story avec une photo"), fichier = el("input");
  fichier.type = "file";
  fichier.accept = "image/*";
  fichier.hidden = true;
  fichier.onchange = async () => {
    const f = fichier.files[0];
    voile.remove();
    if (!f) return;
    let media;
    try { media = await reduire(f); }
    catch (e) { alert("Impossible de lire cette photo. Essaie une autre."); return; }
    const legende = prompt("Ajouter un texte ? (facultatif)", "");
    if (legende === null) return;
    publier(media, legende.trim().slice(0, 200));
  };
  photo.append(fichier);
  const ecrit = el("button", "", "✍️ Story avec du texte");
  ecrit.type = "button";
  ecrit.onclick = () => {
    voile.remove();
    const texte = (prompt("Ton texte :", "") || "").trim().slice(0, 200);
    if (texte) publier("", texte);
  };
  boite.append(photo, ecrit);
  voile.append(boite);
  document.body.append(voile);
}

const fiches = new Map();
async function fiche(uid) {
  if (!fiches.has(uid)) fiches.set(uid, (await getDoc(doc(db, "profils", uid))).data() || {});
  return fiches.get(uid);
}

// Sous la story d'un autre : on note la vue et on propose 💕 et 👍.
function reagir(pied, story) {
  const ref = doc(db, "stories", story, "vues", auth.currentUser.uid);
  let choisie = "";
  const boutons = ["💕", "👍"].map(r => {
    const b = el("button", "reaction", r);
    b.type = "button";
    b.disabled = true;
    b.onclick = async () => {
      const avant = choisie;
      choisie = choisie === r ? "" : r;
      marquer();
      try {
        await setDoc(ref, choisie ? { date: serverTimestamp(), reaction: choisie } : { date: serverTimestamp() });
      } catch (e) { choisie = avant; marquer(); alert("Erreur : " + e.code); }
    };
    return b;
  });
  const marquer = () => boutons.forEach(b => b.classList.toggle("choisie", b.textContent === choisie));
  pied.append(...boutons);
  getDoc(ref).then(async d => {
    if (d.exists()) choisie = d.data().reaction || "";
    else await setDoc(ref, { date: serverTimestamp() });
    marquer();
    boutons.forEach(b => b.disabled = false);
  }).catch(e => console.error(e));
}

// Sous ma story : le nombre de vues, et qui a regardé.
function compterVues(pied, voile, story, pause, reprendre) {
  let vues = [], panneau;
  const b = el("button", "", "👁️ …");
  b.type = "button";
  pied.append(b);
  async function remplir() {
    const lignes = await Promise.all(vues.map(async v => {
      const p = await fiche(v.uid);
      const ligne = el("a", "vue-par");
      ligne.href = "profil.html?u=" + encodeURIComponent(v.uid);
      const rond = el("div", "portrait-vue");
      if (p.photo) {
        const img = el("img");
        img.src = p.photo;
        img.alt = "";
        rond.append(img);
      } else rond.textContent = Array.from(p.nom || "?")[0].toUpperCase();
      ligne.append(rond, el("span", "", p.nom || "Membre"), el("b", "", v.reaction || ""));
      return ligne;
    }));
    const tete = el("div", "tete-vues");
    const croix = el("button", "", "✕");
    croix.type = "button";
    croix.onclick = () => { panneau.remove(); panneau = null; reprendre(); };
    tete.append(el("strong", "", "Vu par " + vues.length), croix);
    panneau?.replaceChildren(tete, ...(lignes.length ? lignes : [el("p", "", "Personne pour le moment.")]));
  }
  b.onclick = () => {
    if (panneau) return;
    pause();
    panneau = el("div", "liste-vues");
    voile.append(panneau);
    remplir().catch(e => console.error(e));
  };
  return onSnapshot(collection(db, "stories", story, "vues"), l => {
    vues = l.docs.map(d => ({ uid: d.id, ...d.data() }));
    const reactions = vues.filter(v => v.reaction).length;
    b.textContent = "👁️ Vu " + vues.length + (reactions ? " · " + reactions + " réaction" + (reactions > 1 ? "s" : "") : "");
    if (panneau) remplir().catch(e => console.error(e));
  }, e => { b.textContent = "👁️ Vues indisponibles"; console.error(e); });
}

// Lecture en plein écran : toucher à droite pour avancer, à gauche pour reculer.
function regarder(liste) {
  let i = 0, minuterie, arretVues;
  const stop = () => { clearTimeout(minuterie); if (arretVues) arretVues(); arretVues = null; };
  const voile = el("div");
  voile.id = "voile-story";
  const fermer = () => { stop(); voile.remove(); };
  function montrer() {
    stop();
    if (i >= liste.length) return fermer();
    const d = liste[i], s = d.data();
    const barres = el("div", "barres");
    liste.forEach((_, n) => barres.append(el("i", n < i ? "vue" : n === i ? "encours" : "")));
    const entete = el("div", "entete-story");
    const nom = el("a", "", s.nom);
    nom.href = "profil.html?u=" + encodeURIComponent(s.uid);
    nom.append(el("small", "", depuis(millis(d))));
    entete.append(nom);
    const user = auth.currentUser;
    if (s.uid === user.uid || ADMINS.includes(user.uid)) {
      const suppr = el("button", "", "🗑️");
      suppr.onclick = async () => {
        clearTimeout(minuterie);
        if (!confirm("Supprimer cette story ?")) return montrer();
        fermer();
        try { await deleteDoc(d.ref); }
        catch (e) { alert("Erreur : " + e.code); }
      };
      entete.append(suppr);
    }
    const croix = el("button", "", "✕");
    croix.onclick = fermer;
    entete.append(croix);
    const contenu = el("div", "contenu-story");
    if (s.media) {
      const img = el("img");
      img.src = s.media;
      img.alt = "";
      contenu.append(img);
    }
    if (s.texte) contenu.append(el("p", "", s.texte));
    contenu.onclick = ev => {
      i += ev.clientX < innerWidth / 3 ? (i ? -1 : 0) : 1;
      montrer();
    };
    const pied = el("div", "pied-story");
    voile.replaceChildren(barres, entete, contenu, pied);
    if (s.uid === user.uid) arretVues = compterVues(pied, voile, d.id, () => {
      clearTimeout(minuterie);
      barres.querySelector(".encours")?.classList.replace("encours", "vue");
    }, () => { i++; montrer(); });
    else reagir(pied, d.id);
    minuterie = setTimeout(() => { i++; montrer(); }, 6000);
  }
  document.body.append(voile);
  montrer();
}

let toutes = [], moi;
function dessiner() {
  const actives = toutes.filter(d => Date.now() - millis(d) < JOUR).sort((a, b) => millis(a) - millis(b));
  const membre = new URLSearchParams(location.search).get("u") || moi;
  const groupes = new Map();
  for (const d of actives) {
    const uid = d.data().uid;
    if (surProfil && uid !== membre) continue;
    if (!groupes.has(uid)) groupes.set(uid, []);
    groupes.get(uid).push(d);
  }
  const cartes = [];
  if (!surProfil || membre === moi) {
    const nouveau = el("button", "story creer");
    nouveau.type = "button";
    nouveau.append(el("b", "", "＋"), "Créer une story");
    nouveau.onclick = creer;
    cartes.push(nouveau);
  }
  // La mienne d'abord, puis les plus récentes.
  const ordre = [...groupes].sort(([a, x], [b, y]) =>
    (b === moi) - (a === moi) || millis(y.at(-1)) - millis(x.at(-1)));
  for (const [uid, liste] of ordre) {
    const s = liste.at(-1).data();
    const c = el("button", "story");
    c.type = "button";
    if (s.media) {
      const img = el("img");
      img.src = s.media;
      img.alt = "";
      c.append(img);
    } else c.append(el("span", "apercu", s.texte));
    c.append(el("span", "nombre", String(liste.length)),
      el("span", "qui-story", uid === moi ? "Ma story" : s.nom));
    c.onclick = () => regarder(liste);
    cartes.push(c);
  }
  bande.replaceChildren(...cartes);
  bande.hidden = !cartes.length;
  bande.style.display = cartes.length ? "" : "none";
}
setInterval(() => { if (moi) dessiner(); }, 60000);

let arret;
onAuthStateChanged(auth, user => {
  if (arret) arret();
  if (!user) return;
  moi = user.uid;
  const membre = new URLSearchParams(location.search).get("u") || moi;
  const demande = surProfil
    ? query(stories, where("uid", "==", membre), limit(40))
    : query(stories, where("date", ">", Timestamp.fromMillis(Date.now() - JOUR)), orderBy("date", "desc"), limit(40));
  arret = onSnapshot(demande, l => {
    toutes = l.docs;
    // Mes anciennes stories sont effacées de la base (marge large si l'heure du téléphone est fausse).
    for (const d of toutes)
      if (d.data().uid === moi && Date.now() - millis(d) > 2 * JOUR) deleteDoc(doc(db, "stories", d.id)).catch(() => {});
    dessiner();
  }, e => console.error(e));
});
