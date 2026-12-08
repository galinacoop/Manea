import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "./demo.css";
import "./meteo.css";
import "./pro.css";
import "./visuel3d.css";
import "./ancien.css";
import { supabase } from "./supabase.js";
import { ecranNouveauMotDePasse } from "./connexion.js";
import { ecranAdmin } from "./admin.js";
import { demarrer, arreter } from "./appli.js";
import { vider } from "./outils.js";

const ancien = document.getElementById("ancien");

// Arrivée depuis un e-mail d'invitation ou de mot de passe oublié :
// on le note avant que la bibliothèque ne nettoie l'adresse.
const arriveePourMotDePasse = /type=(invite|recovery)/.test(location.hash) || location.hash === "#nouveau-mot-de-passe";

async function deconnexion() {
  await supabase.auth.signOut();
  history.replaceState(null, "", location.pathname);
  sessionStorage.removeItem("mdp-choisi");
  vider(ancien);
  arreter();
  demarrer(null);
}

async function lancer() {
  const { data: { session } } = await supabase.auth.getSession();
  vider(ancien);
  if (session && arriveePourMotDePasse && !sessionStorage.getItem("mdp-choisi")) {
    document.body.dataset.stage = "ancien";
    ancien.append(ecranNouveauMotDePasse(() => {
      sessionStorage.setItem("mdp-choisi", "1");
      history.replaceState(null, "", location.pathname);
      lancer();
    }));
    return;
  }
  if (session) {
    const { data: estAdmin } = await supabase.rpc("suis_je_admin");
    if (estAdmin === true) {
      document.body.dataset.stage = "ancien";
      ancien.append(await ecranAdmin(session, deconnexion));
      return;
    }
  }
  demarrer(session);
}

// Connexion de l'admin Manea depuis la page de connexion : on bascule vers l'espace admin.
addEventListener("manea-admin", () => lancer());

lancer();

// Appli installable sur téléphone (seulement sur le site en ligne, pas en développement)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
