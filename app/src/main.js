import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "./style.css";
import { supabase } from "./supabase.js";
import { ecranConnexion, ecranNouveauMotDePasse } from "./connexion.js";
import { ecranAdmin } from "./admin.js";
import { el, vider, logo } from "./outils.js";

const racine = document.getElementById("app");

// Arrivée depuis un e-mail d'invitation ou de mot de passe oublié :
// on le note avant que la bibliothèque ne nettoie l'adresse.
const arriveePourMotDePasse = /type=(invite|recovery)/.test(location.hash) || location.hash === "#nouveau-mot-de-passe";

async function afficher() {
  const { data: { session } } = await supabase.auth.getSession();
  vider(racine);

  if (!session) return racine.append(ecranConnexion());
  if (arriveePourMotDePasse && !sessionStorage.getItem("mdp-choisi")) {
    return racine.append(ecranNouveauMotDePasse(() => {
      sessionStorage.setItem("mdp-choisi", "1");
      history.replaceState(null, "", location.pathname);
      afficher();

// Appli installable sur téléphone (seulement sur le site en ligne, pas en développement)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
    }));
  }

  const { data: estAdmin } = await supabase.rpc("suis_je_admin");
  if (estAdmin === true) return racine.append(await ecranAdmin(session, deconnexion));
  racine.append(await ecranAgence(session));
}

// Pour l'instant, l'espace agence n'affiche qu'un accueil : l'appli métier arrive ensuite.
async function ecranAgence(session) {
  const { data: profil } = await supabase
    .from("profils").select("nom_complet, role, actif, agences(nom, ville)")
    .eq("id", session.user.id).maybeSingle();
  const nomAgence = profil?.agences ? `${profil.agences.nom}${profil.agences.ville ? " (" + profil.agences.ville + ")" : ""}` : "aucune agence";
  return el("div", { class: "page centre" },
    el("div", { class: "carte" },
      logo(),
      el("h1", {}, `Bonjour ${profil?.nom_complet || ""}`.trim()),
      el("p", { class: "doux" }, `Agence : ${nomAgence}`),
      el("p", { class: "doux" }, "Ton compte est prêt. L'appli de l'agence arrive très bientôt ici."),
      el("button", { class: "bouton secondaire", onclick: deconnexion }, "Se déconnecter"),
    ),
  );
}

async function deconnexion() {
  await supabase.auth.signOut();
  sessionStorage.removeItem("mdp-choisi");
  afficher();

// Appli installable sur téléphone (seulement sur le site en ligne, pas en développement)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
}

supabase.auth.onAuthStateChange((evenement) => {
  if (evenement === "SIGNED_IN" || evenement === "SIGNED_OUT") setTimeout(afficher, 0);
});

// Thème clair / sombre selon l'appareil
document.documentElement.dataset.theme = matchMedia("(prefers-color-scheme: dark)").matches ? "sombre" : "clair";

afficher();

// Appli installable sur téléphone (seulement sur le site en ligne, pas en développement)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
