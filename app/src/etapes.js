// Affichage d'une étape (ligne cochable), utilisé par l'accueil et la fiche dossier.
import { el } from "./outils.js";
import { icone } from "./agence.js";
import { cocherEtape, nomCourt } from "./donnees.js";
import { libelleJour, heureCourte, ecartJours } from "./dates.js";

export const equipeTexte = (ctx, ids) => (ids?.length ? ids.map(ctx.prenom).join(", ") : "À attribuer");

export function boutonCoche(ctx, etape) {
  const b = el("button", {
    type: "button", class: "coche", "aria-pressed": String(!!etape.fait),
    "aria-label": `${etape.fait ? "Remettre à faire" : "Marquer comme fait"} : ${etape.intitule}`,
  }, icone("coche"));
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await cocherEtape(etape.id, !etape.fait);
      ctx.toast(etape.fait ? "Remis à faire." : "C'est noté, le bureau le voit tout de suite.");
      ctx.rafraichir();
    } catch (e) { ctx.erreur(e); b.disabled = false; }
  });
  return b;
}

const lienItineraire = (lieu) =>
  el("a", { class: "itineraire", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}`, target: "_blank", rel: "noopener" }, "Itinéraire");

// Délai légal : obsèques entre 24 h et 14 jours après le décès (au-delà : dérogation du préfet)
const FINALES = /Cérémonie|Inhumation|Crémation/;
export function alerteDelai(etape, dossier) {
  if (!FINALES.test(etape.categorie) || !etape.jour || !dossier?.date_deces) return null;
  const n = ecartJours(dossier.date_deces, etape.jour);
  if (n < 1) return el("span", { class: "puce retard" }, "Trop tôt : au moins 24 h après le décès");
  if (n > 14) return el("span", { class: "puce retard" }, "Au-delà de 14 jours : dérogation du préfet");
  return null;
}

// Ligne compacte pour une journée : heure, intitulé, dossier, équipe
export function ligneCreneau(ctx, etape, dossier, { itineraire = false } = {}) {
  const h = heureCourte(etape.heure);
  return el("div", { class: "creneau" + (etape.fait ? " fait" : "") },
    el("span", { class: "heure" + (h ? "" : " journee") }, h || "Journée"),
    el("div", {},
      el("b", {}, etape.intitule),
      el("small", {}, [dossier ? dossier.defunt : "", equipeTexte(ctx, etape.equipe), etape.lieu || ""].filter(Boolean).join(" · ")),
      itineraire && etape.lieu ? lienItineraire(etape.lieu) : null,
    ),
    boutonCoche(ctx, etape),
  );
}

// Ligne détaillée pour la fiche dossier
export function ligneEtape(ctx, etape, dossier, surModifier) {
  const h = heureCourte(etape.heure);
  const quand = `${libelleJour(etape.jour)}${h ? " à " + h : etape.jour ? " · dans la journée" : ""}`;
  return el("div", { class: "etape" + (etape.fait ? " fait" : "") },
    boutonCoche(ctx, etape),
    el("div", {},
      el("b", {}, etape.intitule),
      el("small", {}, [quand, equipeTexte(ctx, etape.equipe), etape.lieu || ""].filter(Boolean).join(" · ")),
      alerteDelai(etape, dossier),
      etape.lieu && !etape.fait ? lienItineraire(etape.lieu) : null,
    ),
    surModifier
      ? el("button", { type: "button", class: "carre", "aria-label": `Modifier : ${etape.intitule}`, onclick: surModifier }, icone("crayon"))
      : el("span"),
  );
}

export const titreDossier = (d) => `${nomCourt(d.defunt)}`;
