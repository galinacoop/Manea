// Accueil : résumé du jour pour le bureau, « ta journée » pour le terrain.
import { el } from "./outils.js";
import { icone } from "./agence.js";
import { progression, trierEtapes } from "./donnees.js";
import { aujourdhui, decaler, dateLongue, libelleJour, majuscule, salutation, heureDe, ecartJours, isoLocal } from "./dates.js";
import { ligneCreneau } from "./etapes.js";

const pluriel = (n, mot, s = "s") => `${n} ${mot}${n > 1 ? s : ""}`;

function resume(etapesJour, etapesDemain) {
  const cer = etapesJour.filter((e) => /Cérémonie|Inhumation|Crémation/.test(e.categorie)).length;
  const rdv = etapesJour.filter((e) => /R1|RDV/.test(e.categorie)).length;
  const tr = etapesJour.filter((e) => /Transfert/.test(e.categorie)).length;
  const reste = etapesJour.filter((e) => !e.fait).length;
  let t;
  if (!etapesJour.length) t = "Aujourd'hui : rien de prévu.";
  else {
    const parts = [cer ? pluriel(cer, "cérémonie") : "aucune cérémonie"];
    if (rdv) parts.push(`${rdv} rendez-vous famille`);
    if (tr) parts.push(pluriel(tr, "transfert"));
    t = `Aujourd'hui : ${parts.join(", ")}, ${reste ? pluriel(reste, "étape") + " encore à faire" : "tout est fait"}.`;
  }
  return `${t} Demain : ${pluriel(etapesDemain.length, "intervention")}.`;
}

const carte = (titre, ...contenu) => el("section", { class: "bloc" }, el("h2", {}, titre), ...contenu);
const vide = (texte) => el("p", { class: "vide" }, texte);

export function vueAccueil(ctx) {
  return ctx.estBureau ? accueilBureau(ctx) : accueilTerrain(ctx);
}

function entete(ctx) {
  return el("div", { class: "salut" },
    el("h1", {}, salutation(ctx.prenom(ctx.moi))),
    el("p", { class: "doux" }, majuscule(dateLongue(aujourdhui(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }))),
  );
}

function accueilBureau(ctx) {
  const { dossiers, etapes, journal } = ctx.data;
  const j = aujourdhui(), dem = decaler(j, 1);
  const dossierDe = (e) => dossiers.find((d) => d.id === e.dossier_id);
  const duJour = trierEtapes(etapes.filter((e) => e.jour === j));
  const deDemain = trierEtapes(etapes.filter((e) => e.jour === dem));
  const etapesDe = (d) => etapes.filter((e) => e.dossier_id === d.id);
  const enCours = dossiers.filter((d) => { const s = etapesDe(d); return !s.length || progression(s) < 100; });
  const aPlanifier = etapes.filter((e) => !e.fait && (!e.jour || !e.equipe.length)).length;
  const enRetard = etapes.filter((e) => !e.fait && e.jour && ecartJours(e.jour, j) > 0).length;
  const faites = duJour.filter((e) => e.fait).length;

  const kpi = (val, texte, cls = "") => el("div", { class: "kpi " + cls }, el("b", {}, val), el("span", {}, texte));

  return el("div", {},
    entete(ctx),
    !dossiers.length ? el("section", { class: "bloc commencer" },
      el("h2", {}, "Pour commencer"),
      el("p", { class: "doux" }, "Aucun dossier pour l'instant. Crée le premier : les étapes, l'équipe et les dates suivront."),
      el("button", { class: "bouton", onclick: () => ctx.aller("dossiers/nouveau") }, "Créer un dossier"),
    ) : null,
    el("section", { class: "bloc resume" },
      el("h2", {}, "Le résumé du jour"),
      el("div", { class: "resume-texte" }, icone("etincelle"), el("p", {}, resume(duJour, deDemain))),
    ),
    el("div", { class: "kpis" },
      kpi(`${faites}/${duJour.length}`, "étapes faites aujourd'hui"),
      kpi(String(enCours.length), enCours.length > 1 ? "dossiers en cours" : "dossier en cours"),
      kpi(String(aPlanifier), "sans date ou sans équipe", aPlanifier ? "bientot" : ""),
      kpi(String(enRetard), enRetard > 1 ? "étapes passées non cochées" : "étape passée non cochée", enRetard ? "retard" : ""),
    ),
    el("div", { class: "colonnes" },
      carte("Aujourd'hui", ...(duJour.length ? duJour.map((e) => ligneCreneau(ctx, e, dossierDe(e))) : [vide("Rien de prévu.")])),
      carte("Dossiers en cours",
        ...(enCours.length ? enCours.map((d) => barreDossier(ctx, d, etapesDe(d))) : [vide("Aucun dossier en cours.")]),
        el("a", { class: "lien", href: "#dossiers" }, "Tous les dossiers"),
      ),
    ),
    el("div", { class: "colonnes" },
      carte("Demain", ...(deDemain.length ? deDemain.map((e) => ligneCreneau(ctx, e, dossierDe(e))) : [vide("Rien de prévu.")])),
      carte("Dernières actions", ...(journal.length ? journal.slice(0, 6).map((l) => ligneJournal(ctx, l)) : [vide("Rien pour l'instant.")])),
    ),
    el("p", { class: "doux petit bientot-texte" }, "Bientôt ici aussi : échéances obligatoires, emploi du temps de l'équipe, carte des cérémonies et rendez-vous famille."),
  );
}

export function barreDossier(ctx, d, etapesDossier) {
  const p = progression(etapesDossier);
  return el("a", { class: "dossier-ligne", href: "#dossier/" + d.id },
    el("span", {}, el("b", {}, d.defunt), el("small", {}, `${d.type_obseques}${d.suivi_par ? " · suivi par " + ctx.prenom(d.suivi_par) : ""}`)),
    el("span", { class: "barre-prog", "aria-hidden": "true" }, el("i", { style: `width:${p}%` })),
    el("span", { class: "pourcent" }, `${p} %`),
  );
}

function ligneJournal(ctx, l) {
  const date = isoLocal(new Date(l.cree_le));
  const jour = date === aujourdhui() ? "" : libelleJour(date) + ", ";
  return el("div", { class: "journal-ligne" },
    el("time", {}, jour + heureDe(l.cree_le)),
    el("p", {}, el("b", {}, ctx.prenom(l.auteur)), " " + l.texte),
  );
}

// ---------- Terrain : sa journée, jour par jour ----------
let jourTerrain = null;
function accueilTerrain(ctx) {
  const { dossiers, etapes } = ctx.data;
  const j = aujourdhui();
  if (!jourTerrain) jourTerrain = j;
  const mesEtapes = etapes.filter((e) => e.equipe.includes(ctx.moi));
  const duJour = trierEtapes(mesEtapes.filter((e) => e.jour === jourTerrain));
  const dossierDe = (e) => dossiers.find((d) => d.id === e.dossier_id);
  const changer = (n) => { jourTerrain = n === 0 ? j : decaler(jourTerrain, n); ctx.rafraichir(); };

  const prochaines = trierEtapes(mesEtapes.filter((e) => !e.fait && e.jour && e.jour > j)).slice(0, 3);

  return el("div", { class: "colonne-tel" },
    entete(ctx),
    el("div", { class: "alerte-douce" }, el("b", {}, "Ta journée"),
      el("small", {}, resume(mesEtapes.filter((e) => e.jour === j), mesEtapes.filter((e) => e.jour === decaler(j, 1))))),
    el("div", { class: "navjour" },
      el("button", { class: "carre", "aria-label": "Jour précédent", onclick: () => changer(-1) }, "‹"),
      el("div", {}, el("b", {}, libelleJour(jourTerrain)),
        Math.abs(ecartJours(j, jourTerrain)) <= 1 ? el("small", {}, majuscule(dateLongue(jourTerrain))) : null),
      el("button", { class: "carre", "aria-label": "Jour suivant", onclick: () => changer(1) }, "›"),
    ),
    jourTerrain !== j ? el("div", { class: "centre-texte" }, el("button", { class: "lien", onclick: () => changer(0) }, "Revenir à aujourd'hui")) : null,
    el("section", { class: "bloc" },
      ...(duJour.length ? duJour.map((e) => ligneCreneau(ctx, e, dossierDe(e), { itineraire: true })) : [vide("Rien de prévu ce jour-là.")]),
    ),
    jourTerrain === j && prochaines.length ? el("section", { class: "bloc" },
      el("h2", {}, "Ensuite"),
      ...prochaines.map((e) => el("div", { class: "creneau-simple" },
        el("b", {}, `${libelleJour(e.jour)}${e.heure ? " à " + e.heure.slice(0, 5) : ""}`),
        el("small", {}, `${e.intitule} · ${dossierDe(e)?.defunt || ""}`))),
    ) : null,
    el("p", { class: "doux petit" }, "Touche le carré quand c'est fait : le bureau le voit tout de suite."),
  );
}
