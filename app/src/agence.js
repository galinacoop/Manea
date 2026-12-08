// Espace d'une agence : menu (sur le côté sur ordinateur, en bas sur téléphone) et écrans.
import { el, vider, traduire } from "./outils.js";
import { chargerTout } from "./donnees.js";
import { vueAccueil } from "./accueil.js";
import { vueDossiers, vueFiche } from "./dossiers.js";

const ic = (d) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "2");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = d;
  return s;
};
export const ICONES = {
  accueil: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
  dossiers: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  sortie: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  alerte: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
  etincelle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  retour: '<path d="M15 6l-6 6 6 6"/>',
  poubelle: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};
export const icone = (nom) => ic(ICONES[nom]);

const SECTIONS = [
  { id: "accueil", titre: "Accueil" },
  { id: "dossiers", titre: "Dossiers" },
];

export async function ecranAgence(session, profil, deconnexion) {
  const estBureau = profil.role === "patron" || profil.role === "conseiller";
  const ctx = {
    session, profil, estBureau,
    estPatron: profil.role === "patron",
    moi: session.user.id,
    data: null,
    nom: (id) => ctx.data?.equipe.find((p) => p.id === id)?.nom_complet || "Ancien compte",
    prenom: (id) => ctx.nom(id).split(" ")[0],
    aller: (route) => { if (location.hash === "#" + route) afficher(); else location.hash = route; },
    rafraichir: () => afficher(),
    toast,
  };

  const nomAgence = profil.agences ? profil.agences.nom : "";
  const vue = el("main", { class: "contenu", id: "vue", tabindex: "-1" });
  const liensMenu = {};
  const liensBas = {};
  for (const s of SECTIONS) {
    liensMenu[s.id] = el("a", { href: "#" + s.id, class: "menu-lien" }, icone(s.id), el("span", {}, s.titre));
    liensBas[s.id] = el("a", { href: "#" + s.id, class: "bas-lien" }, icone(s.id), el("span", {}, s.titre));
  }
  const bulle = el("div", { class: "bulle", role: "status", "aria-live": "polite" });

  const page = el("div", { class: "appli" },
    el("aside", { class: "menu", "aria-label": "Menu principal" },
      el("div", { class: "menu-marque" },
        el("img", { src: "/logo-blanc.svg", alt: "" }),
        el("div", {}, el("b", {}, "Manea"), el("small", {}, nomAgence)),
      ),
      el("nav", { class: "menu-liens" }, Object.values(liensMenu)),
      el("div", { class: "menu-pied" },
        el("div", { class: "menu-moi" }, el("b", {}, profil.nom_complet || session.user.email), el("small", {}, profil.metier || "")),
        el("button", { class: "menu-sortie", onclick: deconnexion }, icone("sortie"), "Se déconnecter"),
      ),
    ),
    el("header", { class: "entete-tel" },
      el("img", { src: "/logo-blanc.svg", alt: "" }),
      el("div", {}, el("b", {}, "Manea"), el("small", {}, nomAgence)),
      el("button", { class: "rond", onclick: deconnexion, "aria-label": "Se déconnecter" }, icone("sortie")),
    ),
    vue,
    el("nav", { class: "bas", "aria-label": "Sections" }, Object.values(liensBas)),
    bulle,
  );

  function toast(texte, erreur = false) {
    bulle.textContent = texte;
    bulle.className = "bulle visible" + (erreur ? " erreur" : "");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (bulle.className = "bulle"), 3500);
  }
  ctx.erreur = (e) => toast(traduire(e), true);

  let enCours = 0;
  async function afficher() {
    const route = location.hash.replace(/^#/, "") || "accueil";
    const [section, id] = route.split("/");
    const actif = section === "dossier" ? "dossiers" : section;
    for (const s of SECTIONS) {
      liensMenu[s.id].toggleAttribute("aria-current", s.id === actif);
      liensBas[s.id].toggleAttribute("aria-current", s.id === actif);
      if (s.id === actif) { liensMenu[s.id].setAttribute("aria-current", "page"); liensBas[s.id].setAttribute("aria-current", "page"); }
    }
    const tour = ++enCours;
    if (!vue.firstChild) vue.append(el("p", { class: "doux" }, "Chargement…"));
    try {
      ctx.data = await chargerTout(estBureau);
      let contenu;
      if (section === "dossiers") contenu = vueDossiers(ctx);
      else if (section === "dossier" && id) contenu = await vueFiche(ctx, id);
      else contenu = vueAccueil(ctx);
      if (tour !== enCours) return;
      const changement = vue.dataset.route !== route;
      vider(vue);
      vue.append(contenu);
      vue.dataset.route = route;
      if (changement) window.scrollTo(0, 0);
    } catch (e) {
      if (tour !== enCours) return;
      vider(vue);
      vue.append(el("p", { class: "message erreur" }, traduire(e)), el("button", { class: "bouton secondaire", onclick: afficher }, "Réessayer"));
    }
  }

  const surHash = () => { if (page.isConnected) afficher(); };
  // Données toujours fraîches quand on revient sur l'appli (téléphone sorti de la poche)
  const surRetour = () => { if (!document.hidden && page.isConnected) afficher(); };
  addEventListener("hashchange", surHash);
  document.addEventListener("visibilitychange", surRetour);
  page.arreter = () => { removeEventListener("hashchange", surHash); document.removeEventListener("visibilitychange", surRetour); };
  afficher();
  return page;
}
