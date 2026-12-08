// Espace admin Manea : réservé à l'administrateur de la plateforme.
// La base refuse de toute façon ces actions à quiconque n'est pas admin.
import { supabase } from "./supabase.js";
import { el, vider, message, traduire, logo } from "./outils.js";

const ROLES = { patron: "Patron", conseiller: "Conseiller / assistant", terrain: "Terrain (sans prix)" };

export async function ecranAdmin(session, deconnexion) {
  const contenu = el("main", { class: "contenu" });
  let onglet = "agences";

  const boutonsOnglets = {
    agences: el("button", { class: "onglet", onclick: () => ouvrir("agences") }, "Agences"),
    comptes: el("button", { class: "onglet", onclick: () => ouvrir("comptes") }, "Comptes"),
  };

  async function ouvrir(nom, filtreAgence) {
    onglet = nom;
    for (const [k, b] of Object.entries(boutonsOnglets)) b.classList.toggle("actif", k === onglet);
    vider(contenu);
    contenu.append(el("p", { class: "doux" }, "Chargement…"));
    const vue = nom === "agences" ? await vueAgences(ouvrir) : await vueComptes(filtreAgence);
    vider(contenu);
    contenu.append(vue);
  }

  const page = el("div", { class: "page" },
    el("header", { class: "barre" },
      logo(),
      el("span", { class: "badge" }, "Admin"),
      el("nav", { class: "onglets" }, Object.values(boutonsOnglets)),
      el("span", { class: "espace" }),
      el("span", { class: "doux petit cache-mobile" }, session.user.email),
      el("button", { class: "bouton secondaire petit", onclick: deconnexion }, "Déconnexion"),
    ),
    contenu,
  );
  await ouvrir("agences");
  return page;
}

// ---------- AGENCES ----------
async function vueAgences(ouvrir) {
  const zone = el("div");
  const [{ data: agences, error }, { data: profils }] = await Promise.all([
    supabase.from("agences").select("*").order("nom"),
    supabase.from("profils").select("agence_id, actif"),
  ]);
  if (error) return el("p", { class: "message erreur" }, traduire(error));

  const nbComptes = (id) => (profils || []).filter((p) => p.agence_id === id && p.actif).length;

  const nom = el("input", { id: "ag-nom", required: true, placeholder: "ex. Pompes funèbres de Soyaux" });
  const ville = el("input", { id: "ag-ville", placeholder: "ex. Soyaux" });
  const formulaire = el("form", { class: "carte formulaire", onsubmit: creer },
    el("h2", {}, "Nouvelle agence"),
    el("div", { class: "ligne" },
      el("div", {}, el("label", { for: "ag-nom" }, "Nom"), nom),
      el("div", {}, el("label", { for: "ag-ville" }, "Ville"), ville),
    ),
    zone,
    el("button", { class: "bouton", type: "submit" }, "Créer l'agence"),
  );

  async function creer(e) {
    e.preventDefault();
    const { error } = await supabase.from("agences").insert({ nom: nom.value.trim(), ville: ville.value.trim() || null });
    if (error) return message(zone, traduire(error));
    ouvrir("agences");
  }

  async function basculer(agence) {
    const texte = agence.active ? `Suspendre l'agence ${agence.nom} ?` : `Réactiver l'agence ${agence.nom} ?`;
    if (!confirm(texte)) return;
    const { error } = await supabase.from("agences").update({ active: !agence.active }).eq("id", agence.id);
    if (error) return alert(traduire(error));
    ouvrir("agences");
  }

  const liste = agences.length
    ? el("table", { class: "tableau" },
        el("thead", {}, el("tr", {}, el("th", {}, "Agence"), el("th", {}, "Ville"), el("th", {}, "Comptes actifs"), el("th", {}, "État"), el("th", {}, ""))),
        el("tbody", {}, agences.map((a) => el("tr", {},
          el("td", { "data-titre": "Agence" }, el("strong", {}, a.nom)),
          el("td", { "data-titre": "Ville" }, a.ville || "—"),
          el("td", { "data-titre": "Comptes" }, String(nbComptes(a.id))),
          el("td", { "data-titre": "État" }, el("span", { class: `pastille ${a.active ? "ok" : "off"}` }, a.active ? "Active" : "Suspendue")),
          el("td", { class: "actions" },
            el("button", { class: "bouton secondaire petit", onclick: () => ouvrir("comptes", a.id) }, "Voir les comptes"),
            el("button", { class: "lien", onclick: () => basculer(a) }, a.active ? "Suspendre" : "Réactiver"),
          ),
        ))),
      )
    : el("p", { class: "doux" }, "Aucune agence pour l'instant.");

  return el("div", {}, el("h1", {}, "Agences"), liste, formulaire);
}

// ---------- COMPTES ----------
async function vueComptes(filtreAgence) {
  const [{ data: agences }, { data: profils, error }] = await Promise.all([
    supabase.from("agences").select("id, nom, ville").order("nom"),
    supabase.from("profils").select("*").order("nom_complet"),
  ]);
  if (error) return el("p", { class: "message erreur" }, traduire(error));

  const conteneur = el("div");
  const nomAgence = (id) => agences.find((a) => a.id === id)?.nom || "Sans agence";

  const filtre = el("select", { id: "filtre", onchange: () => dessiner() },
    el("option", { value: "" }, "Toutes les agences"),
    agences.map((a) => el("option", { value: a.id, selected: a.id === filtreAgence }, a.nom)),
  );

  function dessiner() {
    vider(conteneur);
    const visibles = profils.filter((p) => !filtre.value || p.agence_id === filtre.value);
    conteneur.append(visibles.length
      ? el("table", { class: "tableau" },
          el("thead", {}, el("tr", {}, el("th", {}, "Nom"), el("th", {}, "E-mail"), el("th", {}, "Agence"), el("th", {}, "Rôle"), el("th", {}, "État"), el("th", {}, ""))),
          el("tbody", {}, visibles.map(ligneCompte)),
        )
      : el("p", { class: "doux" }, "Aucun compte."));
  }

  function ligneCompte(p) {
    const choixRole = el("select", { "aria-label": "Rôle", onchange: async () => {
      const { error } = await supabase.from("profils").update({ role: choixRole.value }).eq("id", p.id);
      if (error) { alert(traduire(error)); choixRole.value = p.role; } else p.role = choixRole.value;
    } }, Object.entries(ROLES).map(([v, t]) => el("option", { value: v, selected: v === p.role }, t)));

    return el("tr", { class: p.actif ? "" : "eteint" },
      el("td", { "data-titre": "Nom" }, el("strong", {}, p.nom_complet || "—"), p.metier ? el("div", { class: "doux petit" }, p.metier) : null),
      el("td", { "data-titre": "E-mail" }, p.email || "—"),
      el("td", { "data-titre": "Agence" }, nomAgence(p.agence_id)),
      el("td", { "data-titre": "Rôle" }, choixRole),
      el("td", { "data-titre": "État" }, el("span", { class: `pastille ${p.actif ? "ok" : "off"}` }, p.actif ? "Actif" : "Désactivé")),
      el("td", { class: "actions" },
        el("button", { class: "lien", onclick: () => basculerCompte(p) }, p.actif ? "Désactiver" : "Réactiver"),
      ),
    );
  }

  async function basculerCompte(p) {
    const action = p.actif ? "desactiver" : "reactiver";
    const texte = p.actif ? `Désactiver le compte de ${p.nom_complet || p.email} ? Il ne pourra plus se connecter.` : `Réactiver le compte de ${p.nom_complet || p.email} ?`;
    if (!confirm(texte)) return;
    const { data, error } = await supabase.functions.invoke("gerer-comptes", { body: { action, id: p.id } });
    if (error || data?.erreur) return alert(data?.erreur || traduire(error));
    p.actif = !p.actif;
    dessiner();
  }

  // Formulaire d'invitation
  const zone = el("div");
  const champs = {
    nom_complet: el("input", { id: "c-nom", required: true }),
    email: el("input", { id: "c-email", type: "email", required: true }),
    metier: el("input", { id: "c-metier", placeholder: "ex. Porteur et chauffeur" }),
    agence_id: el("select", { id: "c-agence", required: true },
      agences.map((a) => el("option", { value: a.id, selected: a.id === filtreAgence }, a.nom))),
    role: el("select", { id: "c-role" }, Object.entries(ROLES).map(([v, t]) => el("option", { value: v, selected: v === "conseiller" }, t))),
  };
  const boutonInviter = el("button", { class: "bouton", type: "submit" }, "Envoyer l'invitation");

  async function inviter(e) {
    e.preventDefault();
    boutonInviter.disabled = true;
    message(zone, "");
    const corps = { action: "inviter" };
    for (const [k, c] of Object.entries(champs)) corps[k] = c.value.trim();
    const { data, error } = await supabase.functions.invoke("gerer-comptes", { body: corps });
    boutonInviter.disabled = false;
    if (error || data?.erreur) return message(zone, data?.erreur ? traduire({ message: data.erreur }) : traduire(error));
    message(zone, `Invitation envoyée à ${corps.email}.`, "info");
    profils.push({ id: data.id, ...corps, actif: true });
    for (const k of ["nom_complet", "email", "metier"]) champs[k].value = "";
    dessiner();
  }

  const formulaire = agences.length
    ? el("form", { class: "carte formulaire", onsubmit: inviter },
        el("h2", {}, "Inviter une personne"),
        el("p", { class: "doux petit" }, "Elle reçoit un e-mail pour choisir son mot de passe."),
        el("div", { class: "ligne" },
          el("div", {}, el("label", { for: "c-nom" }, "Nom complet"), champs.nom_complet),
          el("div", {}, el("label", { for: "c-email" }, "E-mail"), champs.email),
        ),
        el("div", { class: "ligne" },
          el("div", {}, el("label", { for: "c-agence" }, "Agence"), champs.agence_id),
          el("div", {}, el("label", { for: "c-role" }, "Rôle"), champs.role),
          el("div", {}, el("label", { for: "c-metier" }, "Métier (affiché)"), champs.metier),
        ),
        zone,
        boutonInviter,
      )
    : el("p", { class: "doux" }, "Crée d'abord une agence.");

  dessiner();
  return el("div", {},
    el("div", { class: "titre-ligne" }, el("h1", {}, "Comptes"), filtre),
    conteneur,
    formulaire,
  );
}
