// Dossiers : liste, création, fiche (infos, famille, étapes, notes).
import { el, vider } from "./outils.js";
import { icone } from "./agence.js";
import {
  CATEGORIES, DUREES, TYPES, LIENS, dureeTexte, progression, trierEtapes,
  creerDossier, modifierDossier, supprimerDossier, enregistrerEtape, supprimerEtape,
  chargerNotes, ajouterNote, supprimerNote,
} from "./donnees.js";
import { aujourdhui, dateLongue, libelleJour, heureDe, isoLocal } from "./dates.js";
import { barreDossier } from "./accueil.js";
import { ligneEtape } from "./etapes.js";

const vide = (texte) => el("p", { class: "vide" }, texte);
let filtre = "cours";
let recherche = "";

// Champ de formulaire avec son libellé
const champ = (libelle, controle, large = false) => el("label", { class: "champ" + (large ? " large" : "") }, el("span", {}, libelle), controle);
const choix = (options, valeur, attrs = {}) =>
  el("select", attrs, options.map(([v, t]) => el("option", { value: v, selected: v === (valeur ?? "") }, t)));
const conseillers = (ctx) => ctx.data.equipe.filter((p) => p.role !== "terrain");

// ---------- LISTE ----------
export function vueDossiers(ctx) {
  const { dossiers, etapes } = ctx.data;
  const etapesDe = (d) => etapes.filter((e) => e.dossier_id === d.id);
  const termine = (d) => { const s = etapesDe(d); return s.length > 0 && progression(s) === 100; };
  const zoneListe = el("div");
  const zoneForm = el("div");

  function dessinerListe() {
    const q = recherche.trim().toLowerCase();
    const liste = dossiers
      .filter((d) => filtre === "tous" || (filtre === "cours" ? !termine(d) : termine(d)))
      .filter((d) => !q || [d.defunt, d.famille_nom].some((t) => (t || "").toLowerCase().includes(q)));
    vider(zoneListe);
    zoneListe.append(el("section", { class: "bloc" },
      ...(liste.length ? liste.map((d) => barreDossier(ctx, d, etapesDe(d)))
        : [vide(dossiers.length ? "Aucun dossier ne correspond." : ctx.estBureau ? "Aucun dossier pour l'instant. Crée le premier avec « Nouveau dossier »." : "Tu n'es prévu sur aucun dossier pour l'instant.")]),
    ));
  }

  const puces = el("div", { class: "puces", role: "group", "aria-label": "Filtrer les dossiers" },
    [["cours", "En cours"], ["termines", "Terminés"], ["tous", "Tous"]].map(([k, t]) => {
      const b = el("button", { type: "button", "aria-pressed": String(filtre === k) }, t);
      b.addEventListener("click", () => {
        filtre = k;
        puces.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        dessinerListe();
      });
      return b;
    }));
  const champRecherche = el("input", { type: "search", placeholder: "Chercher un nom…", value: recherche, "aria-label": "Chercher un dossier", class: "recherche" });
  champRecherche.addEventListener("input", () => { recherche = champRecherche.value; dessinerListe(); });

  const ouvrirForm = () => { vider(zoneForm); zoneForm.append(formNouveau(ctx, () => vider(zoneForm))); zoneForm.querySelector("input")?.focus(); };
  dessinerListe();
  if (location.hash === "#dossiers/nouveau" && ctx.estBureau) setTimeout(ouvrirForm, 0);

  return el("div", {},
    el("div", { class: "titre-page" },
      el("h1", {}, "Dossiers"),
      ctx.estBureau ? el("button", { class: "bouton", onclick: ouvrirForm }, icone("plus"), "Nouveau dossier") : null,
    ),
    zoneForm,
    el("div", { class: "filtres" }, puces, champRecherche),
    zoneListe,
  );
}

function formNouveau(ctx, fermer) {
  const zone = el("div");
  const f = el("form", { class: "formulaire-bloc" },
    el("h2", { class: "large" }, "Nouveau dossier"),
    champ("Nom du défunt", el("input", { name: "defunt", required: true, placeholder: "Ex. : Mme Jeanne Bernard", autocomplete: "off" }), true),
    champ("Type d'obsèques", choix(TYPES.map((t) => [t, t]), "À définir", { name: "type_obseques" })),
    champ("Date du décès", el("input", { type: "date", name: "date_deces", max: aujourdhui() })),
    champ("Suivi par", choix(conseillers(ctx).map((p) => [p.id, p.nom_complet]), ctx.estBureau ? ctx.moi : "", { name: "suivi_par" })),
    champ("Contact famille", el("input", { name: "famille_nom", placeholder: "Ex. : Marie Bernard", autocomplete: "off" })),
    champ("Lien", choix([["", "—"], ...LIENS.map((l) => [l, l])], "", { name: "famille_lien" })),
    champ("Téléphone", el("input", { name: "famille_tel", type: "tel", inputmode: "tel", placeholder: "06 00 00 00 00" })),
    el("div", { class: "large actions-form" },
      el("button", { class: "bouton", type: "submit" }, "Créer le dossier"),
      el("button", { class: "bouton secondaire", type: "button", onclick: fermer }, "Annuler"),
    ),
    zone,
  );
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    for (const k of Object.keys(v)) { v[k] = v[k].trim(); if (!v[k]) v[k] = null; }
    if (!v.defunt) return;
    v.type_obseques = v.type_obseques || "À définir";
    f.querySelector("[type=submit]").disabled = true;
    try {
      const d = await creerDossier(v);
      ctx.toast("Dossier créé. Ajoute maintenant ses étapes.");
      ctx.aller("dossier/" + d.id);
    } catch (err) { ctx.erreur(err); f.querySelector("[type=submit]").disabled = false; }
  });
  return f;
}

// ---------- FICHE ----------
export async function vueFiche(ctx, id) {
  const d = ctx.data.dossiers.find((x) => x.id === id);
  if (!d) return el("div", {}, el("a", { class: "lien", href: "#dossiers" }, "‹ Dossiers"), vide("Ce dossier n'existe pas ou tu n'y as pas accès."));
  const etapes = trierEtapes(ctx.data.etapes.filter((e) => e.dossier_id === d.id));
  const notes = await chargerNotes(d.id);
  const p = progression(etapes);

  const zoneInfos = el("div");
  const zoneEtapes = el("div");

  function dessinerInfos(edition = false) {
    vider(zoneInfos);
    zoneInfos.append(edition ? formInfos(ctx, d, () => dessinerInfos(false)) : infos(ctx, d, ctx.estBureau ? () => dessinerInfos(true) : null));
  }

  let enEdition = null; // id de l'étape en cours de modification, ou "nouvelle"
  function dessinerEtapes() {
    vider(zoneEtapes);
    for (const e of etapes) {
      zoneEtapes.append(ligneEtape(ctx, e, d, ctx.estBureau ? () => { enEdition = enEdition === e.id ? null : e.id; dessinerEtapes(); } : null));
      if (enEdition === e.id) zoneEtapes.append(formEtape(ctx, d, e, () => { enEdition = null; dessinerEtapes(); }));
    }
    if (!etapes.length) zoneEtapes.append(vide(ctx.estBureau ? "Aucune étape : ajoute la première." : "Aucune étape pour toi sur ce dossier."));
    if (enEdition === "nouvelle") zoneEtapes.append(formEtape(ctx, d, null, () => { enEdition = null; dessinerEtapes(); }));
    else if (ctx.estBureau) zoneEtapes.append(el("button", { class: "bouton secondaire", onclick: () => { enEdition = "nouvelle"; dessinerEtapes(); } }, icone("plus"), "Ajouter une étape"));
  }
  dessinerInfos();
  dessinerEtapes();

  return el("div", { class: "fiche" },
    el("a", { class: "lien retour", href: "#dossiers" }, icone("retour"), "Dossiers"),
    el("div", { class: "titre-page" },
      el("div", {}, el("h1", {}, d.defunt), el("p", { class: "doux" }, `${d.type_obseques}${d.suivi_par ? " · suivi par " + ctx.nom(d.suivi_par) : ""}`)),
      el("div", { class: "prog-grand" }, el("span", { class: "barre-prog" }, el("i", { style: `width:${p}%` })), el("b", {}, `${p} %`)),
    ),
    el("div", { class: "colonnes fiche-colonnes" },
      el("section", { class: "bloc" }, el("h2", {}, ctx.estBureau ? "Étapes" : "Tes étapes"), zoneEtapes),
      el("div", { class: "pile" },
        el("section", { class: "bloc" }, el("h2", {}, "Informations"), zoneInfos),
        blocNotes(ctx, d, notes),
        ctx.estPatron ? el("button", { class: "bouton danger", onclick: () => supprimer(ctx, d) }, icone("poubelle"), "Supprimer le dossier") : null,
      ),
    ),
  );
}

function infos(ctx, d, surModifier) {
  const ligne = (t, v) => (v ? el("div", { class: "info" }, el("span", {}, t), el("b", {}, v)) : null);
  return el("div", {},
    ligne("Défunt", d.defunt),
    ligne("Obsèques", d.type_obseques),
    ligne("Décès", d.date_deces ? dateLongue(d.date_deces, { day: "numeric", month: "long", year: "numeric" }) : "Date à renseigner"),
    ligne("Suivi par", d.suivi_par ? ctx.nom(d.suivi_par) : null),
    d.famille_nom || d.famille_tel ? el("div", { class: "info" }, el("span", {}, "Famille"),
      el("b", {}, [d.famille_nom, d.famille_lien ? `(${d.famille_lien.toLowerCase()})` : ""].filter(Boolean).join(" ")),
      d.famille_tel ? el("a", { href: "tel:" + d.famille_tel.replace(/\s/g, ""), class: "lien" }, d.famille_tel) : null) : null,
    surModifier ? el("button", { class: "bouton secondaire petit", onclick: surModifier }, icone("crayon"), "Modifier") : null,
  );
}

function formInfos(ctx, d, fermer) {
  const f = el("form", { class: "formulaire-simple" },
    champ("Nom du défunt", el("input", { name: "defunt", required: true, value: d.defunt })),
    champ("Type d'obsèques", choix(TYPES.map((t) => [t, t]), d.type_obseques, { name: "type_obseques" })),
    champ("Date du décès", el("input", { type: "date", name: "date_deces", value: d.date_deces || "", max: aujourdhui() })),
    champ("Suivi par", choix([["", "—"], ...conseillers(ctx).map((p) => [p.id, p.nom_complet])], d.suivi_par, { name: "suivi_par" })),
    champ("Contact famille", el("input", { name: "famille_nom", value: d.famille_nom || "" })),
    champ("Lien", choix([["", "—"], ...LIENS.map((l) => [l, l])], d.famille_lien, { name: "famille_lien" })),
    champ("Téléphone", el("input", { name: "famille_tel", type: "tel", value: d.famille_tel || "" })),
    el("div", { class: "actions-form" },
      el("button", { class: "bouton", type: "submit" }, "Enregistrer"),
      el("button", { class: "bouton secondaire", type: "button", onclick: fermer }, "Annuler"),
    ),
  );
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    for (const k of Object.keys(v)) { v[k] = v[k].trim(); if (!v[k]) v[k] = null; }
    if (!v.defunt) return;
    try { await modifierDossier(d.id, v); ctx.toast("Enregistré."); ctx.rafraichir(); }
    catch (err) { ctx.erreur(err); }
  });
  return f;
}

function formEtape(ctx, d, etape, fermer) {
  const nouvelle = !etape;
  const e = etape || { intitule: "", categorie: "Autre", jour: null, heure: null, duree_min: 60, lieu: "", equipe: [] };
  const f = el("form", { class: "formulaire-bloc dans-liste" },
    champ("Intitulé", el("input", { name: "intitule", required: true, value: e.intitule, placeholder: "Ex. : Transfert vers la chambre funéraire" }), true),
    champ("Type", choix(CATEGORIES.map((c) => [c, c]), e.categorie, { name: "categorie" })),
    champ("Date", el("input", { type: "date", name: "jour", value: e.jour || "" })),
    champ("Heure", el("input", { type: "time", name: "heure", value: e.heure ? e.heure.slice(0, 5) : "" })),
    champ("Durée", choix(DUREES.map((m) => [String(m), dureeTexte(m)]), String(e.duree_min), { name: "duree_min" })),
    champ("Lieu", el("input", { name: "lieu", value: e.lieu || "", placeholder: "Ex. : Église de Puymoyen (vide : à l'agence)" }), true),
    el("fieldset", { class: "large equipe-choix" }, el("legend", {}, "Équipe"),
      ctx.data.equipe.map((p) => el("label", { class: "personne" },
        el("input", { type: "checkbox", name: "equipe", value: p.id, checked: e.equipe.includes(p.id) }),
        el("span", {}, p.nom_complet, el("small", {}, p.metier || "")),
      ))),
    el("p", { class: "doux petit large" }, "Date vide : « à planifier ». Heure vide : « dans la journée »."),
    el("div", { class: "large actions-form" },
      el("button", { class: "bouton", type: "submit" }, nouvelle ? "Ajouter l'étape" : "Enregistrer"),
      el("button", { class: "bouton secondaire", type: "button", onclick: fermer }, "Annuler"),
      nouvelle ? null : el("button", { class: "bouton danger", type: "button", onclick: async () => {
        if (!confirm(`Supprimer l'étape « ${e.intitule} » ?`)) return;
        try { await supprimerEtape(e.id); ctx.toast("Étape supprimée."); ctx.rafraichir(); } catch (err) { ctx.erreur(err); }
      } }, "Supprimer l'étape"),
    ),
  );
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const fd = new FormData(f);
    const champs = {
      intitule: fd.get("intitule").trim(),
      categorie: fd.get("categorie"),
      jour: fd.get("jour") || null,
      heure: fd.get("heure") || null,
      duree_min: Number(fd.get("duree_min")),
      lieu: fd.get("lieu").trim() || null,
      equipe: fd.getAll("equipe"),
    };
    if (!champs.intitule) return;
    if (nouvelle) champs.dossier_id = d.id;
    f.querySelector("[type=submit]").disabled = true;
    try { await enregistrerEtape(nouvelle ? null : e.id, champs); ctx.toast(nouvelle ? "Étape ajoutée." : "Enregistré."); ctx.rafraichir(); }
    catch (err) { ctx.erreur(err); f.querySelector("[type=submit]").disabled = false; }
  });
  setTimeout(() => f.querySelector("input")?.focus(), 0);
  return f;
}

function blocNotes(ctx, d, notes) {
  const texte = el("textarea", { placeholder: "Écris une note (souhaits de la famille, consignes…)", "aria-label": "Nouvelle note", rows: "3" });
  const bouton = el("button", { class: "bouton", type: "button" }, "Ajouter la note");
  bouton.addEventListener("click", async () => {
    const t = texte.value.trim();
    if (!t) return texte.focus();
    bouton.disabled = true;
    try { await ajouterNote(d.id, t, ctx.moi); ctx.toast("Note ajoutée."); ctx.rafraichir(); }
    catch (err) { ctx.erreur(err); bouton.disabled = false; }
  });
  return el("section", { class: "bloc" },
    el("h2", {}, "Notes"),
    ...notes.map((n) => {
      const date = isoLocal(new Date(n.cree_le));
      const peutSuppr = n.auteur === ctx.moi || ctx.estBureau;
      return el("div", { class: "note" },
        el("p", {}, n.texte),
        el("small", {}, `${ctx.prenom(n.auteur)}, ${libelleJour(date).toLowerCase()} à ${heureDe(n.cree_le)}`),
        peutSuppr ? el("button", { class: "lien petit", onclick: async () => {
          if (!confirm("Supprimer cette note ?")) return;
          try { await supprimerNote(n.id); ctx.rafraichir(); } catch (err) { ctx.erreur(err); }
        } }, "Supprimer") : null,
      );
    }),
    notes.length ? null : vide("Aucune note."),
    texte,
    bouton,
  );
}

async function supprimer(ctx, d) {
  if (!confirm(`Supprimer définitivement le dossier ${d.defunt}, avec ses étapes et ses notes ?`)) return;
  try { await supprimerDossier(d.id); ctx.toast("Dossier supprimé."); ctx.aller("dossiers"); }
  catch (err) { ctx.erreur(err); }
}
