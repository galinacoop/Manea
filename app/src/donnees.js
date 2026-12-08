// Accès aux données de l'agence (Supabase). La base filtre déjà selon le rôle :
// le terrain ne reçoit que ses propres étapes et les dossiers où il est prévu.
import { supabase } from "./supabase.js";

export const CATEGORIES = ["Transfert", "Soins", "Mairie", "Démarches", "RDV famille", "R1 agence", "Mise en bière", "Cérémonie", "Inhumation", "Crémation", "Marbrerie", "Remise urne", "Autre"];
export const DUREES = [15, 30, 45, 60, 90, 120, 180, 240];
export const TYPES = ["À définir", "Inhumation", "Crémation"];
export const LIENS = ["Fille", "Fils", "Conjoint", "Conjointe", "Frère", "Sœur", "Petit-enfant", "Autre"];

export const dureeTexte = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);

function verifier({ data, error }) {
  if (error) throw error;
  return data;
}

// Charge tout ce qu'il faut pour l'accueil et les dossiers, en une fois.
export async function chargerTout(estBureau) {
  const [dossiers, etapes, equipe, journal] = await Promise.all([
    supabase.from("dossiers").select("*").order("cree_le", { ascending: false }).then(verifier),
    supabase.from("etapes").select("*").then(verifier),
    supabase.from("profils").select("id, nom_complet, metier, role, actif").eq("actif", true).order("nom_complet").then(verifier),
    estBureau
      ? supabase.from("journal").select("*").order("cree_le", { ascending: false }).limit(30).then(verifier)
      : Promise.resolve([]),
  ]);
  return { dossiers, etapes, equipe, journal };
}

export const chargerNotes = (dossierId) =>
  supabase.from("notes_dossier").select("*").eq("dossier_id", dossierId).order("cree_le").then(verifier);

export const ajouterNote = (dossierId, texte, auteur) =>
  supabase.from("notes_dossier").insert({ dossier_id: dossierId, texte, auteur }).then(verifier);

export const supprimerNote = (id) => supabase.from("notes_dossier").delete().eq("id", id).then(verifier);

export const cocherEtape = (id, fait) => supabase.from("etapes").update({ fait }).eq("id", id).then(verifier);

export const creerDossier = (champs) =>
  supabase.from("dossiers").insert(champs).select().single().then(verifier);

export const modifierDossier = (id, champs) => supabase.from("dossiers").update(champs).eq("id", id).then(verifier);

export const supprimerDossier = (id) => supabase.from("dossiers").delete().eq("id", id).select().then((r) => {
  const lignes = verifier(r);
  if (!lignes.length) throw new Error("Suppression refusée : seul le patron peut supprimer un dossier.");
});

export const enregistrerEtape = (id, champs) =>
  (id ? supabase.from("etapes").update(champs).eq("id", id) : supabase.from("etapes").insert(champs)).then(verifier);

export const supprimerEtape = (id) => supabase.from("etapes").delete().eq("id", id).then(verifier);

// ---------- Calculs ----------
export const progression = (etapes) => (etapes.length ? Math.round((etapes.filter((e) => e.fait).length / etapes.length) * 100) : 0);

// Tri : par date (à planifier en dernier), puis par heure (« dans la journée » en dernier)
export const trierEtapes = (liste) =>
  [...liste].sort((a, b) => (a.jour || "9999").localeCompare(b.jour || "9999") || (a.heure || "99").localeCompare(b.heure || "99"));

export const nomCourt = (n) => (n || "").trim().split(/\s+/).pop();
