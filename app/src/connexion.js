import { supabase } from "./supabase.js";
import { el, message, traduire, logo } from "./outils.js";

export function ecranConnexion() {
  const zone = el("div");
  const email = el("input", { type: "email", id: "email", autocomplete: "username", required: true });
  const mdp = el("input", { type: "password", id: "mdp", autocomplete: "current-password", required: true });
  const bouton = el("button", { class: "bouton", type: "submit" }, "Se connecter");

  async function seConnecter(e) {
    e.preventDefault();
    bouton.disabled = true;
    message(zone, "");
    const { error } = await supabase.auth.signInWithPassword({ email: email.value.trim(), password: mdp.value });
    bouton.disabled = false;
    if (error) message(zone, traduire(error));
  }

  async function oubli() {
    const adresse = email.value.trim();
    if (!adresse) return message(zone, "Écris d'abord ton e-mail, puis clique à nouveau.");
    const { error } = await supabase.auth.resetPasswordForEmail(adresse, {
      redirectTo: `${location.origin}/#nouveau-mot-de-passe`,
    });
    if (error) return message(zone, traduire(error));
    message(zone, "Si un compte existe, un e-mail vient de partir pour choisir un nouveau mot de passe.", "info");
  }

  return el("div", { class: "page centre" },
    el("form", { class: "carte", onsubmit: seConnecter },
      logo(),
      el("h1", {}, "Connexion"),
      el("label", { for: "email" }, "E-mail"), email,
      el("label", { for: "mdp" }, "Mot de passe"), mdp,
      zone,
      bouton,
      el("button", { class: "lien", type: "button", onclick: oubli }, "Mot de passe oublié ?"),
      el("p", { class: "doux petit" }, "Pas de compte ? Les comptes sont créés par Manea sur demande de ton agence."),
    ),
  );
}

export function ecranNouveauMotDePasse(fini) {
  const zone = el("div");
  const mdp = el("input", { type: "password", id: "mdp1", autocomplete: "new-password", minlength: "10", required: true });
  const mdp2 = el("input", { type: "password", id: "mdp2", autocomplete: "new-password", minlength: "10", required: true });
  const bouton = el("button", { class: "bouton", type: "submit" }, "Enregistrer");

  async function enregistrer(e) {
    e.preventDefault();
    if (mdp.value.length < 10) return message(zone, "Au moins 10 caractères.");
    if (mdp.value !== mdp2.value) return message(zone, "Les deux mots de passe ne sont pas identiques.");
    bouton.disabled = true;
    const { error } = await supabase.auth.updateUser({ password: mdp.value });
    bouton.disabled = false;
    if (error) return message(zone, traduire(error));
    fini();
  }

  return el("div", { class: "page centre" },
    el("form", { class: "carte", onsubmit: enregistrer },
      logo(),
      el("h1", {}, "Choisis ton mot de passe"),
      el("p", { class: "doux" }, "Au moins 10 caractères. Il te servira à chaque connexion."),
      el("label", { for: "mdp1" }, "Nouveau mot de passe"), mdp,
      el("label", { for: "mdp2" }, "Encore une fois"), mdp2,
      zone,
      bouton,
    ),
  );
}
