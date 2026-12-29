// Prévient un membre : « J'aime », commentaire, invitation…
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

export function prevenir(destinataire, type, cible = "") {
  const de = getAuth().currentUser?.uid;
  if (!de || !destinataire || destinataire === de) return;
  // Un seul avis par personne et par sujet, même si elle retouche « J'aime ».
  setDoc(doc(getFirestore(), "notifications", destinataire, "items", de + "_" + type + "_" + cible),
    { de, type, cible, date: serverTimestamp() }).catch(e => console.error(e));
}
