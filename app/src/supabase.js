import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const cle = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !cle) {
  document.body.textContent = "Configuration manquante : VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY (voir app/.env.example).";
  throw new Error("Configuration Supabase manquante");
}

export const supabase = createClient(url, cle);
