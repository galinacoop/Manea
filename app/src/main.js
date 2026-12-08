import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "./style.css";
import { supabase } from "./supabase.js";
import { ecranConnexion, ecranNouveauMotDePasse } from "./connexion.js";
import { ecranAdmin } from "./admin.js";
import { ecranAgence } from "./agence.js";
import { el, vider, logo } from "./outils.js";

const racine = document.getElementById("app");

// Arrivée depuis un e-mail d'invitation ou de mot de passe oublié :
// on le note avant que la bibliothèque ne nettoie l'adresse.
const arriveePourMotDePasse = /type=(invite|recovery)/.test(location.hash) || location.hash === "#nouveau-mot-de-passe";

let tour = 0;
async function afficher() {
  const t = ++tour;
  const { data: { session } } = await supabase.auth.getSession();
  let ecran;
  if (!session) ecran = ecranConnexion();
  else if (arriveePourMotDePasse && !sessionStorage.getItem("mdp-choisi")) {
    ecran = ecranNouveauMotDePasse(() => {
      sessionStorage.setItem("mdp-choisi", "1");
      history.replaceState(null, "", location.pathname);
      afficher();
    });
  } else {
    const { data: estAdmin } = await supabase.rpc("suis_je_admin");
    if (t !== tour) return;
    ecran = estAdmin === true ? await ecranAdmin(session, deconnexion) : await espaceAgence(session);
  }
  if (t !== tour) { ecran.arreter?.(); return; }
  racine.firstChild?.arreter?.();
  vider(racine);
  racine.append(ecran);
}

// Compte d'agence : l'appli de l'agence (accueil, dossiers…)
async function espaceAgence(session) {
  const { data: profil, error } = await supabase
    .from("profils").select("nom_complet, metier, role, actif, agence_id, agences(nom, ville)")
    .eq("id", session.user.id).maybeSingle();
  if (error || !profil || !profil.agence_id || !profil.actif) {
    return el("div", { class: "page centre" },
      el("div", { class: "carte" },
        logo(),
        el("h1", {}, "Compte pas encore prêt"),
        el("p", { class: "doux" }, error ? "Impossible de charger ton compte. Vérifie ta connexion internet." : "Ton compte n'est rattaché à aucune agence. Contacte Manea."),
        el("button", { class: "bouton secondaire", onclick: deconnexion }, "Se déconnecter"),
      ),
    );
  }
  return ecranAgence(session, profil, deconnexion);
}

async function deconnexion() {
  await supabase.auth.signOut();
  history.replaceState(null, "", location.pathname);
  sessionStorage.removeItem("mdp-choisi");
  afficher();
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
