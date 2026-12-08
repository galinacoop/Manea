// Manea : gestion des comptes, réservée à l'admin Manea.
// Actions : inviter (envoie l'e-mail d'invitation), desactiver, reactiver.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reponse = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { ...cors, "Content-Type": "application/json" } });

const ROLES = ["patron", "conseiller", "terrain"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non permise" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const cleAnon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const cleService = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1. Qui appelle ? On vérifie avec son propre jeton que c'est bien l'admin Manea.
  const jeton = req.headers.get("Authorization") ?? "";
  const appelant = createClient(url, cleAnon, { global: { headers: { Authorization: jeton } } });
  const { data: estAdmin, error: errAdmin } = await appelant.rpc("suis_je_admin");
  if (errAdmin || estAdmin !== true) return reponse({ erreur: "Réservé à l'administrateur Manea" }, 403);

  const admin = createClient(url, cleService, { auth: { persistSession: false } });
  let corps: Record<string, unknown>;
  try { corps = await req.json(); } catch { return reponse({ erreur: "Demande illisible" }, 400); }

  const action = corps.action;

  if (action === "inviter") {
    const email = String(corps.email ?? "").trim().toLowerCase();
    const nom_complet = String(corps.nom_complet ?? "").trim();
    const metier = corps.metier ? String(corps.metier).trim() : null;
    const role = String(corps.role ?? "");
    const agence_id = String(corps.agence_id ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reponse({ erreur: "E-mail invalide" }, 400);
    if (!nom_complet) return reponse({ erreur: "Nom manquant" }, 400);
    if (!ROLES.includes(role)) return reponse({ erreur: "Rôle inconnu" }, 400);
    const { data: agence } = await admin.from("agences").select("id").eq("id", agence_id).maybeSingle();
    if (!agence) return reponse({ erreur: "Agence introuvable" }, 400);

    const origine = req.headers.get("origin") ?? undefined;
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: origine ? `${origine}/#nouveau-mot-de-passe` : undefined,
    });
    if (error) return reponse({ erreur: error.message }, 400);
    // Agence et rôle rangés côté serveur (app_metadata), puis dans le profil.
    await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: { agence_id, role, nom_complet, metier },
    });
    const { error: errProfil } = await admin.from("profils")
      .update({ agence_id, role, nom_complet, metier, email })
      .eq("id", data.user.id);
    if (errProfil) return reponse({ erreur: errProfil.message }, 500);
    return reponse({ ok: true, id: data.user.id });
  }

  if (action === "desactiver" || action === "reactiver") {
    const id = String(corps.id ?? "");
    const actif = action === "reactiver";
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: actif ? "none" : "876000h" });
    if (error) return reponse({ erreur: error.message }, 400);
    const { error: errProfil } = await admin.from("profils").update({ actif }).eq("id", id);
    if (errProfil) return reponse({ erreur: errProfil.message }, 500);
    return reponse({ ok: true });
  }

  return reponse({ erreur: "Action inconnue" }, 400);
});
