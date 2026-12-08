// Petit outil pour fabriquer des éléments sans framework.
export function el(balise, attributs = {}, ...enfants) {
  const n = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle.startsWith("on")) n.addEventListener(cle.slice(2), valeur);
    else if (cle === "class") n.className = valeur;
    else if (valeur === true) n.setAttribute(cle, "");
    else n.setAttribute(cle, valeur);
  }
  for (const e of enfants.flat()) {
    if (e === null || e === undefined || e === false) continue;
    n.append(e instanceof Node ? e : document.createTextNode(String(e)));
  }
  return n;
}

export function vider(n) { while (n.firstChild) n.firstChild.remove(); }

export function message(zone, texte, type = "erreur") {
  vider(zone);
  if (texte) zone.append(el("p", { class: `message ${type}`, role: type === "erreur" ? "alert" : "status" }, texte));
}

// Traduit les erreurs courantes de Supabase en phrases simples.
export function traduire(erreur) {
  const m = (erreur?.message || String(erreur || "")).toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Ton adresse n'est pas encore confirmée : ouvre le lien reçu par e-mail.";
  if (m.includes("banned")) return "Ce compte est désactivé. Contacte Manea.";
  if (m.includes("password should be")) return "Mot de passe trop faible : au moins 10 caractères.";
  if (m.includes("rate limit") || m.includes("too many")) return "Trop d'essais. Réessaie dans quelques minutes.";
  if (m.includes("already been registered") || m.includes("already registered")) return "Un compte existe déjà avec cet e-mail.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Pas de connexion internet.";
  return erreur?.message || "Une erreur est survenue.";
}

export function logo() {
  return el("div", { class: "logo" },
    el("img", { src: "/logo.svg", alt: "" }),
    el("span", {}, "Manea"),
  );
}
